# Design

## Context

This change builds on the native slash-command change (branch `feat/native-slash-commands`, not yet merged). That change plans for:

- `Command = { data, execute(interaction, store), autocomplete?(interaction, store) }`;
- dispatch that routes autocomplete interactions to `command.autocomplete`;
- global registration of every command's `data` at startup;
- interaction-based `ok`/`fail` replies;
- `/list` attribution read from `created_by`/`created_at`, which probably turns `store.getAll` into rows.

Where this design names those pieces, it means their shape after that change lands. If they land differently, adapt the call sites; the decisions below do not depend on them.

Today the store has one `games` table, created with `CREATE TABLE IF NOT EXISTS` and no schema version. Discord autocomplete facts used below, from the Discord interactions docs:

- a choice is `{ name, value }`: `name` is the label shown (1–100 characters) and `value` is what the command receives (a string of up to 100 characters);
- an autocomplete response holds at most 25 choices and must be sent within 3 seconds;
- autocomplete options accept free text that is not among the choices.

## Goals / Non-Goals

**Goals:**
- Turn the user's chosen suggestion back into a Steam app id and name reliably, while still telling it apart from free text.
- Add no dependencies, configuration or API keys.
- Upgrade deployed databases in place, safely.

**Non-Goals:**
- Caching search results per query, and handling Steam rate limits beyond failing soft.
- Re-checking stored names against Steam, or back-filling app ids for existing games.
- Covers in `/list` (follow-up).

## Decisions

### 1. Suggestion value is `steam:<appid>`; the label is the Steam name

Discord sends the command the choice's `value`, not its label, so the value must identify the game. Each choice is `{ name: <Steam name, cut to 100 chars>, value: "steam:<appid>" }`. In `execute`, a value matching `^steam:(\d+)$` is a chosen suggestion; anything else is free text and goes through `GameNameSchema` as today.

The `steam:` prefix makes a chosen suggestion distinguishable from free text such as a game literally named "1942". A user who types `steam:367520` by hand gets the same result as choosing it, which is harmless.

Alternatives:
- *value = the name*: execute would have to search Steam again by name, which is ambiguous (several "Doom"s) and costs a call per add.
- *value = `<appid>|<name>`*: carries everything, but names near 100 characters would be cut off, and the 100-character limit would then decide what is stored.

### 2. id → name: in-memory map filled by searches, with an `appdetails` fallback

Every search response stores `appid → name` in a module-level `Map` in `steam.ts`. `execute` reads the name from there, so the normal path makes no extra Steam call. On a miss (the bot restarted between typing and submitting, or the value was typed by hand), it calls `https://store.steampowered.com/api/appdetails?appids=<id>&filters=basic` and uses `data.name`. If that fails or `success` is false, it throws a `UserError` asking the user to try again (see the `game-suggestions` spec).

The map is cleared once it reaches 1,000 entries (`shortcut:` comment): names are a few dozen bytes each, and a miss only costs one fallback call.

Alternative: always call `appdetails` in `execute`. That is one code path, but every `/add` would then depend on Steam answering within Discord's 3-second window.

### 3. Search via `storesearch`, filtered by name

`GET https://store.steampowered.com/api/storesearch/?term=<q>&cc=us&l=en` takes about 0.4 s, needs no key, matches partial words ("hollow kn") and returns `id` and `name`. Every result has `type: "app"`, so DLC cannot be told apart by type. Results whose names match `/\b(soundtrack|ost|dlc)\b/i` are dropped.

Checked and rejected:
- the games-only search (`/search/results?category1=998&json=1`) returns nothing for partial words;
- `/search/suggest?f=games` does not filter at all;
- `appdetails` per result gives the real type but costs up to 25 calls per keystroke.

Searches use `AbortSignal.timeout(2000)`, leaving room under the 3-second deadline. Empty or whitespace-only input returns `[]` without a request. Any error (network, timeout, non-OK status, bad JSON) returns `[]`. The autocomplete handler also catches failures of `interaction.respond` itself (an expired token), so a late answer never reaches the error reply path.

### 4. Images are derived from the app id; only the id is stored

The column is `steam_app_id INTEGER NULL`. The cover is `https://cdn.akamai.steamstatic.com/steam/apps/<id>/header.jpg` (checked: 200, image/jpeg) and the link is `https://store.steampowered.com/app/<id>`. Both come from small helpers in `steam.ts`. Discord fetches the image itself, so `/random` and the `/add` reply make no Steam call for it.

Alternative: store the `tiny_image` URL that search returns. It is a tiny 231×87 capsule with a hashed path, and storing it would add a column without adding value.

### 5. Preview = the existing embed plus optional fields

The reply helper (`ok`, as reshaped by the slash-command change) gets optional `{ title, url, image, footer }` fields. `/add` and `/random` keep their spec'd text as the description and add the Steam fields when the game has an id. A free-text game gets exactly today's embed plus the "added by" mention. No new message format (such as components v2) is needed for two replies.

### 6. Schema versioning with `PRAGMA user_version`

`store.ts` keeps its `CREATE TABLE IF NOT EXISTS` (version 0 shape), then applies an ordered `migrations: string[]` array starting at `user_version`, and sets `user_version = migrations.length`, all in one transaction. Migration 1 is `ALTER TABLE games ADD COLUMN steam_app_id INTEGER`. New and deployed databases go through the same path. SQLite's `ADD COLUMN` with no default is instant and keeps the existing rows.

`add(channelId, name, createdBy, steamAppId?: number)` stores the id, or NULL. Reads return rows that include `steamAppId: number | null`. If the slash-command change has not already turned `getAll` into rows, this change does that, and updates `/list` and the tests to use `.name`.

## Risks / Trade-offs

- [Unofficial Steam endpoints with no documented rate limit] → Searches fail soft to "no suggestions", and the bot keeps working. If they break or get limited, swap the source behind `steam.ts` (IGDB was the considered fallback).
- [The name filter misses DLC without "DLC" in the name, such as "Hollow Knight - Gods & Nightmares"] → Accepted. A user can still pick it, and that is no worse than free text.
- [The legacy `header.jpg` path could stop working for some apps] → Discord just shows no image; the reply text is unaffected.
- [The `us` region hides region-locked games] → Accepted for now; the region could come from config later.
- [Search is per keystroke] → Discord already throttles autocomplete events, and a small group stays well under any plausible limit. A query cache is a follow-up if logs show failures.

## Migration Plan

Deploy as usual. On first start, the store moves the database from `user_version` 0 to 1 by adding the column, and existing games get NULL. Rollback: the previous version ignores the extra column (it selects named columns and inserts without it), so downgrading needs no database change.
