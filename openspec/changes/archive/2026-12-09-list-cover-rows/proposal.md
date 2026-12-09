# Proposal

## Why

`/list` is a plain numbered text list, even though games added from a Steam suggestion now carry a Steam app id and a cover. The group wants to see at a glance what is on the list, in a compact layout without the large banner images that the `/add` and `/random` previews use.

## What Changes

- `/list` replies with one row per game, inside a frame with the bot's yellow accent, under a "Games on this list (N)" heading.
- Each row shows the game's name in bold, then when it was added and "By @user", each on its own line in small grey text. Rows are not numbered.
- Rows for games with a Steam app id show the game's cover as a small image to the right of the text. Games without an app id (typed by hand, or added before Steam suggestions) get a text-only row.
- Discord allows at most 40 layout parts per message, so the first 12 games are shown as rows. Any further games are listed after them as compact text lines (`Name (@user · time)`) under "...and N more".
- Listing still does not notify the people it mentions, and game names are still shown literally.
- Error replies (such as "No games added") are unchanged.

Out of scope: links to store pages in list rows (the `/add` and `/random` previews have them), paging buttons, and a cap on list size.

**Depends on** the `steam-game-suggestions` change (branch `feat/game-suggestions`), which stores the Steam app id and provides the cover URL.

## Capabilities

### New Capabilities

### Modified Capabilities
- `game-list`: the "List games" requirement changes from one text line per game to rows with optional covers, with a text fallback after 12 games.

## Impact

- `src/commands/list.ts`: builds the new reply.
- `src/discord/reply.ts`: a way to send a reply in Discord's newer layout format (a channel reply with no mention notifications).
- `src/games/steam.ts`: exposes the cover URL for one game, which `steamPreview` already builds.
- `src/discord/dispatch.test.ts`: the test harness learns to read the new layout's text and images.
- No new dependencies, configuration or storage changes. discord.js 14.28 already includes the builders for this layout.
