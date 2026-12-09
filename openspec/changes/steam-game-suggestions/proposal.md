# Proposal

## Why

When adding a game, people type its name from memory, so the same game gets spelled several ways and replies are plain text. Once the bot uses native slash commands, Discord can suggest real game names while the user types. Those suggestions can carry a Steam app id, which gives each game a cover image for nicer `/add` and `/random` replies.

## What Changes

- `/add`'s name option suggests matching Steam games while the user types, up to 25 at a time. Soundtracks and DLC are left out.
- Choosing a suggestion saves the game under its Steam name and remembers its Steam app id. Users can still submit any text they like; those games have no app id.
- The `/add` reply becomes a game preview: it keeps the "Added <name> to the poll" text, shows the Steam cover image, links to the store page, and names who added it.
- The `/random` reply shows the picked game the same way, keeping its "Best of N" and "Picked: **<name>**" text.
- The games table gets a nullable `steam_app_id` column. The bot upgrades existing databases in place at startup, using a schema version number (`PRAGMA user_version`). Existing lists keep working; their games just have no image.
- If Steam is slow or unreachable, the bot shows no suggestions. Free-text `/add`, `/list` and `/random` still work.

Out of scope: a new `/list` layout with covers (follow-up, after the slash-command change's `/list` attribution lands), other game databases (IGDB etc.), and attaching Steam ids to games added before this change.

**Depends on** the in-progress native slash-command change (branch `feat/native-slash-commands`): its optional per-command `autocomplete` hook, interaction-based replies, and global command registration.

## Capabilities

### New Capabilities
- `game-suggestions`: suggesting real game names from Steam while typing a game name, filtering out non-games, and how the chosen suggestion maps back to a name and app id.

### Modified Capabilities
- `game-list`: adds a requirement that `/add` replies with a game preview (cover, store link, who added it) when the game has a Steam app id.
- `game-picker`: adds a requirement that the `/random` reply shows the same preview for the picked game.
- `bot-runtime`: adds a requirement that existing databases are upgraded in place at startup without losing games.

## Impact

- New `src/games/steam.ts`: Steam store search, filtering, and image/store URLs.
- `src/commands/add.ts`: `autocomplete` handler, decoding the chosen value, preview reply.
- `src/commands/random.ts`: preview reply.
- `src/games/store.ts`: schema versioning and migration, `steam_app_id` on add and on read.
- Reply helper (`src/discord/reply.ts`, as reshaped by the slash-command change): an optional image, link and footer on the embed.
- External calls to Steam's unofficial, keyless `store.steampowered.com/api/storesearch` and `/api/appdetails` endpoints. No new dependencies and no new configuration.
