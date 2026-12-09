# Proposal

## Why

Commands are plain messages that start with `/`, so typing `/add` opens Discord's own command menu, which gets in the way. Discord doesn't know the bot's commands, so it can't list them or hint at their arguments. The bot also needs the privileged Message Content intent to read them. Registering them as native slash commands fixes all three.

## What Changes

- **BREAKING**: Commands become native Discord slash commands, registered at startup. The bot no longer reads chat messages, and a typed `/add Hades` message gets no reply.
- **BREAKING**: The bot no longer needs the Message Content intent. Servers that invited it with only the `bot` scope must re-invite it with the `applications.commands` scope.
- Each command and option shows up in Discord's `/` menu with its description. The commands work in server channels and in DMs with the bot.
- `/remove` suggests the channel's stored games as you type the name. You can still type a name that's not on the list, which still gets "Game not found".
- `/random`'s `N` becomes a whole-number option limited to 1–100 by Discord itself, so values out of range can't be sent.
- `/list` shows who added each game and when.
- Game names that contain Discord formatting characters (such as `**Hades**`) are shown as typed in replies, instead of being formatted.
- Error replies are visible only to the person who ran the command. Successful replies stay visible to the whole channel.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `bot-runtime`: Slash commands registered with Discord replace the `/`-prefixed text commands. The bot no longer needs message content, commands work in DMs, and error replies become private.
- `game-list`: `/remove` suggests the stored games, `/list` shows who added each game and when, and game names in replies are no longer formatted by Discord.
- `game-picker`: Discord validates `N` as an option instead of the bot parsing it from text.

## Impact

- **Code**:
  - Command definitions and the `Command` type change from message-based to interaction-based (`src/commands/*`).
  - Dispatch moves from `MessageCreate` to `InteractionCreate`, and command registration is added at startup (`src/discord/*`, `src/bot.ts`).
  - Replies go through the interaction (`src/discord/reply.ts`).
  - The store returns who added each game and when, and gains a lookup for suggestions that doesn't throw (`src/games/store.ts`).
  - `TriesSchema` is removed (`src/games/schemas.ts`).
- **Tests**:
  - The dispatch tests are rewritten around fake interactions.
  - The store tests gain cases for attribution and suggestions.
  - The `TriesSchema` tests are removed.
- **Discord setup**:
  - The Message Content intent can be turned off.
  - The invite needs the `applications.commands` scope.
  - The README's Commands and Configuration sections change.
- **Data**: There's no schema change. `created_by` and `created_at` are already stored.
- **Related work**: a planned change on `feat/game-suggestions` (suggestions for `/add`, and a later `/list` rework) builds on this change's command shape and its suggestions lookup.
