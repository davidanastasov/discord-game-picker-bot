# Design

## Context

- `src/discord/dispatch.ts` reads `MessageCreate` events, splits `/name args...`, and calls `command.execute(message, args, store)`.
- `src/discord/reply.ts` sends embeds with `message.channel.send`.
- `src/bot.ts` asks for the `Guilds`, `GuildMessages`, `MessageContent` and `DirectMessages` intents, plus `Partials.Channel` for DMs.
- The store already saves `created_by` (a Discord user id) and `created_at` (SQLite `CURRENT_TIMESTAMP`, UTC) for each game. `getAll` returns names only and throws `UserError("No games added")` when the list is empty.

See proposal.md for why, and the delta specs for the required behavior.

## Goals / Non-Goals

**Goals:**
- Keep the existing command module layout and the `UserError` / `parse` error path. Only the transport moves from messages to interactions.
- Give other changes a command shape that has an optional autocomplete hook. The planned `/add` suggestions on `feat/game-suggestions` will use it.

**Non-Goals:**
- Splitting `/list` output that exceeds 4096 characters. Attribution makes each line longer, so the limit is reached sooner (see Risks).
- Per-server command registration, or a separate deploy script.
- Schema migrations, since no column changes. The planned `feat/game-suggestions` change owns the first one.

## Decisions

### D1. Command shape
```ts
type Command = {
  data: SlashCommandOptionsOnlyBuilder;   // name, description, options
  execute(interaction: ChatInputCommandInteraction, store: GameStore): Promise<void>;
  autocomplete?(interaction: AutocompleteInteraction, store: GameStore): Promise<void>;
};
```
- The `name` and `description` fields move into `data`, so each is defined once. The `commands` map is keyed by `data.name`.
- Options:
  - `add`: required string `name`.
  - `remove`: required string `name` with `autocomplete: true`.
  - `random`: optional integer `n`, with `min 1` and `max 100`.
- Every option has a description.
- **Alternative**: plain JSON command definitions. The builder is already part of discord.js, so it adds no dependency, and it type-checks option names and limits.

### D2. Registration: global, at startup, bulk overwrite
- On `ClientReady`, the bot calls `client.application.commands.set(defs)`. `defs` is every command's `data.toJSON()`, with `contexts: [Guild, BotDM]` and `integration_types: [GuildInstall]` set in one place.
- Bulk overwrite is idempotent and removes stale commands, so no deploy script or state is needed.
- If registration fails, the error is logged and the bot keeps running. Commands registered earlier keep working.
- **Alternative**: register per server for instant updates. That needs a server id in config, and global updates are fast enough for a small bot.
- **Alternative**: a separate `deploy-commands` script. That's one more step to forget, and startup registration is cheap.

### D3. Dispatch on `InteractionCreate`
- `createInteractionHandler(store)` replaces `createMessageHandler`:
  - `isChatInputCommand()` runs `execute`, with the same try/catch as today: a `UserError` shows its message, anything else gets the generic reply and a log.
  - `isAutocomplete()` runs `autocomplete` when the command has one. Any error is logged, and the bot doesn't respond to that autocomplete request, so Discord shows that loading failed.
- Unknown command names are ignored, as before.
- Intents shrink to `[Guilds]`, and `Partials` goes away. Interactions arrive whatever the intents are, DMs included.

### D4. Replies
- `ok(interaction, text)` calls `interaction.reply({ embeds })`, which everyone in the channel sees.
- `fail(interaction, text)` replies with `flags: MessageFlags.Ephemeral`. It uses `followUp` instead if the interaction was already replied to.
- Colors are unchanged.
- Every command replies once, and the synchronous SQLite work finishes well inside Discord's 3-second window, so no `deferReply` is needed.

### D5. Store: attribution and suggestions
- `getAll(channelId)` returns `{ name, createdBy, createdAt }[]`. `createdAt` is Unix seconds, from `unixepoch(created_at)` in SQL. `getAll` still throws on an empty list. `random` maps rows to names.
- `names(channelId)` returns a `string[]` that's empty when there are no games. Autocomplete uses it, so autocomplete never sees a `UserError`. It reuses the same SELECT.
- `/remove` autocomplete filters with the same case folding the store uses for keys, then `slice(0, 25)`. Filtering in JavaScript is fine at this list size.

### D6. `/list` line format
`1. Hades (<@123> · <t:1767261600:R>)`, which Discord renders as "1. Hades (@David · 3 days ago)".
- The reply is an embed, and mentions inside an embed don't notify anyone, so no `allowedMentions` setting is needed.
- `<t:…:R>` shows relative time ("3 days ago") in each viewer's locale, and the full date on hover.

### D7. Delete `TriesSchema`
Discord enforces the integer range, so `interaction.options.getInteger("n") ?? 1` replaces the schema and its tests. `GameNameSchema` stays: string options can still arrive as whitespace only, and the bot keeps validating its own input.

### D8. Escape game names with `escapeMarkdown`
Every reply that shows a game name (`add`, `remove`, `list`, `random`) passes the name through discord.js's `escapeMarkdown`, with heading, list and masked-link escaping turned on, because `/remove`'s reply starts with the name. The stored name stays exactly as typed, and autocomplete choices aren't escaped, because Discord shows them as plain text.
- **Alternative**: escape once when saving. That would corrupt the stored names and the duplicate check, so it was rejected.

## Risks / Trade-offs

- [Discord shows a `/list` embed over 4096 characters as an error] → With attribution, that happens at about 60–70 games instead of about 150. This is accepted for now, since the planned `/list` rework on `feat/game-suggestions` is the natural place to paginate.
- [Servers that invited the bot without the `applications.commands` scope don't see the commands] → The README documents an invite URL with both scopes. Re-inviting keeps the data, because lists are keyed by channel id.
- [Users type `/add Hades` as plain text out of habit and get nothing] → Accepted. Discord's own menu opens as soon as they type `/`, which steers them to the real command.
- [A brand-new global command can take a short while to appear in clients after the first start] → One-time and harmless. Restarting the Discord client refreshes the menu.

## Migration Plan

1. Deploy the new image. On first start the bot registers the five commands.
2. Turn off the Message Content intent in the Developer Portal. That's optional but recommended.
3. If the commands don't show up in a server, re-invite the bot with the `bot` and `applications.commands` scopes.
4. To roll back, redeploy the previous image and turn the Message Content intent back on. The registered slash commands would then be orphaned and do nothing. Clear them by running `commands.set([])` once, or leave them.
