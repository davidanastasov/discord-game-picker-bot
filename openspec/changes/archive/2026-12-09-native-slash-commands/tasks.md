# Tasks

## 1. Store: attribution and suggestions

- [x] 1.1 Change `getAll` to return `{ name, createdBy, createdAt }` rows, with `createdAt` in Unix seconds from `unixepoch(created_at)`. It still throws "No games added" when the list is empty. Verify with a store test that checks the rows' fields and order.
- [x] 1.2 Add a `names(channelId)` method that returns an empty array instead of throwing. Verify with store tests for an empty channel and for per-channel scoping.

## 2. Interaction-based commands

- [x] 2.1 Change the `Command` type to `{ data, execute(interaction, store), autocomplete?(interaction, store) }` (design D1), and key the `commands` map by `data.name`. Verify with `bun run check`.
- [x] 2.2 Port `add`, `clear` and `list` to `ChatInputCommandInteraction`, with option descriptions. `list` renders `N. name (<@id> · <t:ts:R>)` (D6). Verify in the dispatch tests (task 3.3).
- [x] 2.3 Port `remove`, with an autocomplete `name` option that filters `names()` case-insensitively and caps at 25 (D5). Verify with dispatch tests for an empty query, a narrowing query, per-channel scoping and the 25 cap.
- [x] 2.4 Port `random` to an optional integer option `n` (1–100), defaulting to 1. Delete `TriesSchema` and its tests (D7). Verify that `bun test` passes and `bun run check` is clean.
- [x] 2.5 Escape game names with discord.js `escapeMarkdown` in the `add`, `remove`, `list` and `random` replies (D8). Verify with dispatch tests for `**Hades**` and `_x_`.

## 3. Discord wiring

- [x] 3.1 Rewrite `reply.ts`: `ok` replies publicly, and `fail` replies ephemerally, using `followUp` if the interaction was already replied to (D4). Verify in the dispatch tests (task 3.3).
- [x] 3.2 Replace `createMessageHandler` with `createInteractionHandler`, which routes chat-input commands and autocomplete as in D3. Verify in the dispatch tests (task 3.3).
- [x] 3.3 Rewrite `dispatch.test.ts` around fake interactions. Keep the existing behavior cases (add, duplicate, remove, list, clear, random, unexpected error). Add cases for the attribution format, an ephemeral error reply, an unknown command, and autocomplete that throws, which gets logged with no response. Verify that `bun test` passes.
- [x] 3.4 In `bot.ts`: reduce the intents to `[Guilds]`, drop `Partials`, attach the interaction handler, and on `ClientReady` register `commands.set(...)` with `contexts` [Guild, BotDM] and `integration_types` [GuildInstall], logging any failure (D2). Verify with `bun run check`.

## 4. Docs and end-to-end check

- [x] 4.1 Update the README:
  - The Commands table shows the slash commands, the option names and `/remove` suggestions.
  - Drop the Message Content intent instruction.
  - Document inviting with the `bot` and `applications.commands` scopes.

  Verify that the README has no remaining mention of message-based commands.
- [x] 4.2 Run the bot against a test server, and verify by hand:
  - The `/` menu lists all five commands with descriptions.
  - `/remove` suggests the stored games.
  - `/random n:0` can't be sent.
  - `/list` shows mentions and times.
  - A failing `/remove` is visible only to the person who ran it.
  - The commands work in a DM with the bot.

## Workflow follow-up

- Tell the `feat/game-suggestions` session when this lands: the `Command` shape, the `autocomplete` hook and `store.names()` are ready to build on.
- Archive the change after review.
