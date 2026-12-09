# Tasks

## 1. Reply plumbing

- [x] 1.1 Export `coverUrl(id)` from `src/games/steam.ts` and make `steamPreview` use it (design §4). Verify that `steam.test.ts` covers `coverUrl` and that the existing `steamPreview` test still passes.
- [x] 1.2 Add `okLayout(interaction, container)` to `src/discord/reply.ts`, sending the `IsComponentsV2` flag and `allowedMentions: { parse: [] }` (design §3). Extend the fake `reply` in `dispatch.test.ts` to read layout replies into `text`, `images` and `allowedMentions` (design §6). Verify with `bun run check` and an unchanged `bun test` run.

## 2. `/list` rows

- [x] 2.1 Rewrite `src/commands/list.ts` to build the container: the heading "Games on this list (N)", a section with a thumbnail (alt text = name) for each of the first 12 games that has a Steam app id, and a text display for each that has none (design §1, §5). Move the existing `/list` assertions to the new format, and add harness tests for: the "Steam game and typed game" scenario (one image, on the Steam row), the heading count, literal names, `allowedMentions.parse` being empty, and "No games added" still being an ephemeral red embed.
- [x] 2.2 Add the overflow text display for games after the twelfth, in today's line format under "...and M more" (design §2). Verify with harness tests for exactly 12 games (no "...and" line, 12 rows) and for 15 games (12 rows, "...and 3 more", games 13 to 15 as text without images), and that the 15-game reply uses at most 40 components.

## 3. Check in Discord and document

- [x] 3.1 In a test server, run `/list` with a Steam game, a typed game and 13+ games. Check that the rows render, that the overflow lines appear, and that nobody mentioned gets a notification. Judge how the `header.jpg` thumbnail is cropped; if it looks poor, switch thumbnails to the poster image as design §4 describes and re-run `bun test`. Record which image was kept in design §4.
- [x] 3.2 Update `README.md`'s `/list` row to say that it shows covers for Steam games, and verify that the README table stays aligned.

## Workflow follow-up

- Archive after `steam-game-suggestions` is archived, since this change builds on its Steam app id.
