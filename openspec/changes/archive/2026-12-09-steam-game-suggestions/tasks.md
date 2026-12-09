# Tasks

## 0. Prerequisite

- [x] 0.1 Rebase `feat/game-suggestions` onto the merged native slash-command change. Verify that `Command` has an optional `autocomplete` hook, that dispatch routes autocomplete interactions to it, and that `bun run check && bun test` pass before any change below.

## 1. Storage: schema version and Steam app id

- [x] 1.1 In `src/games/store.ts`, add the ordered migrations array, applied from `PRAGMA user_version` in one transaction. Migration 1 is `ALTER TABLE games ADD COLUMN steam_app_id INTEGER` (design §6). Verify with a test in `store.test.ts`: build a version-0 table with rows, open the store, and check that the rows and their order are kept, that `user_version` is 1, and that opening again changes nothing.
- [x] 1.2 Extend `add` with an optional `steamAppId`, and return `steamAppId: number | null` on read rows. If `getAll` still returns strings, switch it to rows and update `/list`, `/random` and the existing tests. Verify with store tests for adding with and without an id and reading it back, and with `bun test` green.

## 2. Steam search module

- [x] 2.1 Create `src/games/steam.ts` with `searchGames(query)`: storesearch with a 2 s timeout, the soundtrack/OST/DLC name filter, at most 25 results, names cut to 100 characters, `[]` on empty input or any failure, and filling the id → name map (cleared at 1,000 entries; `shortcut:` comment). Verify with `steam.test.ts`, which stubs `fetch`: filtered results, no fetch for blank input, and `[]` on network error, non-OK status and timeout.
- [x] 2.2 Add `gameName(id)` (map first, then the `appdetails` fallback, throwing a `UserError` on failure), plus `coverUrl(id)` and `storeUrl(id)`. Verify with tests for a map hit with no fetch, a fallback hit, a fallback with `success: false`, and a network failure (each error case throws a `UserError`).

## 3. `/add` suggestions and preview

- [x] 3.1 Mark `/add`'s name option as autocomplete in its builder, and add `autocomplete`, which responds with `{ name, value: "steam:<id>" }` choices from `searchGames` and swallows respond errors. Verify the choice mapping with a unit test, and by hand in a test server: typing "hollow kn" suggests Hollow Knight, and typing "baldur" shows no DLC or soundtrack.
- [x] 3.2 In `execute`, decode `^steam:(\d+)$` to an id plus `gameName(id)`, and treat any other value as free text through `GameNameSchema`. Then call `store.add` with the id. Verify with a unit test of the decode, covering a Steam value, free text, and a numeric-looking free-text name such as "1942".
- [x] 3.3 Give the reply helper optional title/url/image/footer fields, and make the `/add` reply a preview: "Added <name> to the poll", the "added by" mention, plus cover and store link when there is an id. Verify by hand: a chosen suggestion shows the cover and link, and free text shows neither.

## 4. `/random` preview

- [x] 4.1 Make `/random` reply with the same preview for the picked row, keeping "Best of N" / "Picked: **<name>**". Verify that `bun test` passes and, by hand, that picking a Steam game shows its cover while a free-text game shows plain text.

## 5. Docs and integration

- [x] 5.1 Update `README.md` usage: `/add` suggests Steam games, free text still works, and Steam is called without a key. Verify that the README matches the new behavior.
- [x] 5.2 End-to-end check against a copy of a pre-change `games.db`: the bot starts and upgrades it, `/list` is unchanged, `/add` adds a suggestion with its preview, and `bun run check && bun test` pass.

## Workflow follow-up

- Follow-up change: `/list` with covers, building on the slash-command change's attribution layout.
- Archive this change after review; it must be archived after the slash-command change.
