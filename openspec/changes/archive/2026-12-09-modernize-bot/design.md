# Design

## Context

The bot is about 200 lines of CommonJS:
- `bot.js` dispatches `/`-prefixed messages to command modules loaded from `commands/`.
- `utils/db.js` wraps `nedb`, writing to `./games.db` inside the image's working directory.
- `utils/randomGame.js` calls random.org through `axios`.

The Docker image is `node:14-alpine` and runs as root with no volume. CI only builds and pushes a multi-arch (amd64/arm64) image to GHCR. There are no tests, no linter, and no README.

See proposal.md for why. Required behavior is in `specs/game-list`, `specs/game-picker` and `specs/bot-runtime`.

## Goals / Non-Goals

**Goals:**
- Keep runtime dependencies to `discord.js` and `valibot`, and have the runtime provide everything else: TypeScript, SQLite, `.env` loading, test runner.
- Give every input (env and command arguments) one validation path, so a new command only declares a schema.
- Group `src/` by responsibility, so the domain (`games/`) is testable without Discord.
- Make the storage and picking logic pure enough to unit-test without Discord.
- Make CI fail on lint, type or test errors before it publishes an image.

**Non-Goals:**
- Discord application (slash) commands or interaction-based UI.
- Splitting `/list` output that exceeds Discord's 4096-character embed limit (existing limitation).
- Migrating data from `nedb` (it was never persisted).
- An ORM or migration framework.

## Decisions

### D1. Bun as runtime and toolchain
Bun runs `.ts` directly and ships `bun:sqlite`, automatic `.env` loading, `bun test` and `--watch`. That replaces `dotenv`, `nodemon`, a TS build step and an SQLite package.
- **Alternative**: Node 24 LTS, using type stripping, `node:sqlite`, `--env-file` and `node --test`. It's equally dependency-free, but type stripping restricts TS syntax and needs `.ts` import extensions, and `node:sqlite` is less settled.
- **Risk**: discord.js runs on Bun in practice but doesn't officially support it, so task group 1 starts with a login spike (see Risks).

### D2. TypeScript without a build step
- `tsconfig.json` has `strict`, `noEmit`, `module`/`target` `ESNext`, `moduleResolution: bundler` and `types: ["bun"]`.
- Bun runs the sources directly. `tsc --noEmit` is used for type-checking only, in CI and locally.
- `typescript` and `@types/bun` are dev dependencies.
- **Alternative**: no type-checking, relying on Bun's transpile. That gives none of the TS benefit, so it was rejected.

### D3. Biome for lint and format
One dev dependency and one `biome.json` with defaults. CI runs `biome ci`. The project has no ESLint or Prettier config to keep compatible with.

### D4. discord.js v14, keeping prefix text commands
- **Intents**: `Guilds`, `GuildMessages`, `MessageContent`.
- **API changes**: `messageCreate` replaces `message`, `EmbedBuilder` replaces `MessageEmbed`, and messages are sent with `channel.send({ embeds: [...] })`.
- The `/` text-prefix behavior stays as specified in `bot-runtime`.
- **Alternative**: move to slash commands now. That changes how users interact with the bot, so it's left for a separate change.
- `MessageContent` is a privileged intent that must be enabled in the developer portal. Without it, every command is silently ignored.

### D5. Explicit command registry instead of directory scanning
- `src/commands/index.ts` exports a `Map` of the five commands. The `Command` type lives in `src/commands/types.ts`.
- **Alternative**: keep `readdirSync` plus dynamic `import`. For five files that adds async loading and loses type checking for no gain.
- The command shape stays `{ name, description, execute(message, args) }`.

### D6. Storage: `bun:sqlite`, one table, lowercased key
```sql
CREATE TABLE IF NOT EXISTS games (
  id         INTEGER PRIMARY KEY,
  channel_id TEXT NOT NULL,
  name       TEXT NOT NULL,
  name_key   TEXT NOT NULL,          -- name.toLowerCase()
  UNIQUE (channel_id, name_key)
);
```
- **Literal matching**: lookups are parameterized equality on `name_key`, so pattern characters have no special meaning.
- **Uniqueness**: duplicates are caught by the UNIQUE constraint, not by a check-then-insert sequence.
- **Order**: listing orders by `id`, which is insertion order.
- **Why not `COLLATE NOCASE`**: it only folds ASCII. The spec requires case-insensitivity for non-ASCII names too (`Ōkami`), and `toLowerCase()` covers that.
- **Setup**: the schema is created on open. `src/games/store.ts` exports `openGameStore(path)` (`:memory:` in tests), which exposes the same four operations as today: add, remove, getAll, clear.
- **Input**: the store receives names already validated and trimmed by `GameNameSchema` (D12). It doesn't re-validate them.
- **Path**: from `DB_PATH`, default `./data/games.db`. The parent directory is created with `mkdirSync({ recursive: true })`.
- **Alternatives**:
  - `@seald-io/nedb` (maintained fork): keeps the old model, but the user asked for SQLite.
  - An ORM such as Drizzle: too much for four queries.

### D7. Picker: `crypto.randomInt`, pure function, injectable RNG
- `src/games/picker.ts` exports `pick(count, n, rand = crypto.randomInt)`, which draws `n` indices in `[0, count)` and tallies them. Among the indices with the highest tally it calls `rand` once more to choose.
- N is validated by `TriesSchema` (D12) before `pick` is called.
- Injecting `rand` lets tests force ties.
- `crypto.randomInt` is a CSPRNG with unbiased range mapping.
- **Alternative**: `Math.random`. It isn't cryptographically secure, and the spec requires a secure source.

### D8. Errors: one `UserError` class, one reply helper
- `src/shared/errors.ts` defines `UserError`. The store throws it for already added, not found and no games. `parse` (D12) throws it for invalid input, such as an empty name or a bad N.
- `src/discord/reply.ts` sends the yellow (`0xffff00`) success and red (`0xff0000`) error embeds. The five commands today each repeat about 10 lines of embed code.
- The dispatcher in `bot.ts` wraps every `execute` call. A `UserError` is replied with its message. Any other error is logged and replied with a generic message. This satisfies "Failures are reported and survived".

### D9. Config: Valibot env schema
- `src/config/env.ts` exports `loadConfig(env)`. It validates `env` with a Valibot object schema:
  - `DISCORD_TOKEN`: string, trimmed, non-empty, with a message naming the variable.
  - `DB_PATH`: optional, default `./data/games.db`.
- It returns `{ token, dbPath }`, or throws listing every issue (from `safeParse`).
- `bot.ts` calls it first, then prints the problems and exits 1 on failure.
- It takes `env` as a parameter so tests can run it without touching `process.env`.
- **Alternative**: hand-written checks. They'd work for two variables, but env would then be the one input that doesn't use the shared validation approach (D12).

### D10. Container
```dockerfile
FROM oven/bun:1-alpine
WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile --production
COPY src ./src
RUN mkdir -p /data && chown bun:bun /data
USER bun
ENV DB_PATH=/data/games.db
VOLUME /data
CMD ["bun", "src/bot.ts"]
```
- `oven/bun` publishes amd64 and arm64 Alpine images, so the existing multi-arch build keeps working.
- A comment in the Dockerfile documents running it with a named volume (`-v gamepicker-data:/data`).

### D11. CI
- A new `checks` job runs `oven-sh/setup-bun`, then `bun install --frozen-lockfile`, `bunx biome ci`, `bunx tsc --noEmit` and `bun test`.
- The existing `docker` job gets `needs: checks`. Its push conditions stay unchanged.

### D12. Valibot for input validation
- **Schemas**: input rules are Valibot schemas.
  - `src/games/schemas.ts` holds the game rules: `GameNameSchema` (trim, non-empty, message "A game name is required") and `TriesSchema` (optional, default `"1"`, `/^\d+$/`, converted to a number, 1..100, message "N must be between 1 and 100").
  - The env schema lives in `config/env.ts` (D9).
- **Helper**: `src/shared/validation.ts` exports `parse(schema, input)`. It returns the typed output, or throws `UserError` with the first issue's message, which the dispatcher already turns into a red reply (D8). A command validates its arguments with one `parse` call, so a new command needs only a schema and that call. `/add` and `/remove` pass `args.join(" ")`. `/random` passes `args[0]`, which is `undefined` when N is omitted, so the schema default applies.
- **Why Valibot**:
  - Its API is built from small functions (`pipe`, `trim`, `regex`, `transform`), and transforms give typed output, so N arrives as a number.
  - Zod v4 would serve equally well. Small bundle size, Valibot's usual selling point, doesn't matter on a server. The user chose Valibot.
- **Alternatives**:
  - Hand-written checks per command: every new command would repeat parse-and-error code.
  - A schema on the `Command` object that the dispatcher parses before `execute`: neater, but each command needs generic typing (a `defineCommand<TSchema>` helper) to keep the parsed output typed through the `Map`. Not worth it for five commands. Easy to add later on top of `parse`.

### Layout
```
src/
  bot.ts               entry: loadConfig -> openGameStore -> client -> createMessageHandler -> login
  config/
    env.ts             loadConfig(env), Valibot env schema         + env.test.ts
  commands/
    index.ts           registry Map<string, Command>
    types.ts           Command type
    add.ts  remove.ts  list.ts  clear.ts  random.ts
  games/               domain: rules, storage, picking (no Discord imports)
    schemas.ts         GameNameSchema, TriesSchema                 + schemas.test.ts
    store.ts           openGameStore(path) -> add/remove/getAll/clear + store.test.ts
    picker.ts          pick(count, n, rand)                        + picker.test.ts
  discord/
    dispatch.ts        createMessageHandler(store): prefix parsing, routing, error replies + dispatch.test.ts
    reply.ts           ok()/fail() embeds
  shared/
    errors.ts          UserError
    validation.ts      parse(schema, input)                        + validation.test.ts
```
Tests sit next to the module they cover, where `bun test` finds them by default.

## Risks / Trade-offs

- **discord.js misbehaves under Bun** (gateway, compression, voice-less but still `ws`-based). → Spike first (task 1.4). If it fails, fall back to Node 24 (D1 alternative). Only `games/store.ts` (`bun:sqlite` → `node:sqlite`) and the scripts/Dockerfile would change, because the code is ESM TS either way.
- **Message Content intent not enabled** → the bot connects but ignores every command. → Task 1.1 checks the portal toggle before anything else.
- **Anonymous volume**: `VOLUME /data` without a named mount still loses data when the container is re-created. → The Dockerfile comment shows the named-volume run, and deployment uses a named volume (Migration step 2).
- **Volume permissions**: a pre-existing volume owned by root isn't writable by the `bun` user. → The image creates `/data` owned by `bun`. New named volumes inherit that ownership. Existing hosts mounting a root-owned directory need a `chown`.
- **`toLowerCase()` isn't full Unicode case folding** (e.g. `ß` vs `SS`). → Acceptable for game names, and still better than the old regex `i` flag.
- **Output change**: "Requests left" disappears from `/random` and `API_KEY` is ignored. → Called out as BREAKING in the proposal.

## Migration Plan

1. Enable the Message Content intent for the bot application in the Discord developer portal.
2. Deploy the new image with `DISCORD_TOKEN` set and a named volume mounted at `/data`. `API_KEY` can be removed from the deployment's environment.
3. Old `games.db` data is not migrated. Lists start empty.
4. **Rollback**: redeploy the previous image by its `:<sha>` tag from GHCR. The new SQLite file on `/data` is ignored by the old image, which writes `./games.db` in its own filesystem.
