# Tasks

## 1. Toolchain and discord.js-on-Bun spike

- [x] 1.1 Enable the Message Content privileged intent for the bot application in the Discord developer portal (manual); verify the toggle shows as enabled
- [x] 1.2 Replace yarn/Node setup with Bun: rewrite `package.json` (`"type": "module"`, dependencies `discord.js@^14` and `valibot`, dev dependencies `@biomejs/biome`, `typescript`, `@types/bun`; scripts `start: bun src/bot.ts`, `dev: bun --watch src/bot.ts`, `check: biome check && tsc --noEmit`, `test: bun test`), remove `axios`/`dotenv`/`nedb`, delete `yarn.lock`; verify `bun install` succeeds and writes `bun.lock`
- [x] 1.3 Add `tsconfig.json` (D2) and `biome.json` (D3); verify `bunx tsc --noEmit` and `bunx biome check` both run without config errors
- [x] 1.4 Spike: minimal `src/bot.ts` on discord.js v14 with intents `Guilds`, `GuildMessages`, `MessageContent` that logs in and logs incoming message content; verify with a real token that it prints "Logged in as …" and logs a test message's text. If it fails under Bun, stop and revisit D1 before continuing

## 2. Config and shared validation

- [x] 2.1 Add `src/shared/errors.ts` (`UserError`) and `src/shared/validation.ts` `parse(schema, input)` per D12; add `src/shared/validation.test.ts` showing valid input returns the typed output and invalid input throws `UserError` with the schema's message; verify `bun test` passes
- [x] 2.2 Implement `src/config/env.ts` `loadConfig(env)` with a Valibot env schema per D9, returning `{ token, dbPath }` (default `./data/games.db`) or throwing with every issue listed; add `src/config/env.test.ts` covering missing token, empty and whitespace-only token, default and custom `DB_PATH`; verify `bun test` passes
- [x] 2.3 Update `.env.example` (renamed from `example.env`): remove `API_KEY`, add commented `DB_PATH`; verify it lists exactly the variables `loadConfig` reads

## 3. Storage (game-list)

- [x] 3.1 Add `GameNameSchema` to `src/games/schemas.ts` per D12; add `src/games/schemas.test.ts` showing empty and whitespace-only names fail with "A game name is required" and surrounding whitespace is trimmed; verify `bun test` passes
- [x] 3.2 Implement `src/games/store.ts` `openGameStore(path)` per D6 (schema on open, parent dir created, add/remove/getAll/clear, duplicate/not-found/no-games as `UserError`); verify `tsc --noEmit` passes
- [x] 3.3 Add `src/games/store.test.ts` using `:memory:` covering every `game-list` scenario that does not need Discord: per-channel isolation, case-insensitive duplicate incl. `Ōkami`/`ōKAMI`, literal `C++` add and `.*` remove, remove missing, insertion-order listing, empty list error, clear counts (3 and 0), plus a file-path test that reopening the same file keeps games; verify `bun test` passes

## 4. Picking (game-picker)

- [x] 4.1 Add `TriesSchema` to `src/games/schemas.ts` per D12; extend `src/games/schemas.test.ts`: missing input gives 1, accepts "1"/"100" as numbers, rejects "0"/"101"/"abc"/"2.5" with "N must be between 1 and 100"; verify `bun test` passes
- [x] 4.2 Implement `src/games/picker.ts` `pick(count, n, rand = crypto.randomInt)` with random tie-break per D7; add `src/games/picker.test.ts`: `pick` with count 1 always returns 0; injected `rand` forcing a tie shows both tied indices can be returned and the non-tied cannot; verify `bun test` passes

## 5. Bot and commands

- [x] 5.1 Add `src/discord/reply.ts` with success (`0xffff00`) and error (`0xff0000`) embed helpers using `EmbedBuilder` and `channel.send({ embeds })`; verify `tsc --noEmit` passes
- [x] 5.2 Add `src/commands/types.ts` (`Command`) and port `add`, `remove`, `list`, `clear`, `random` to `src/commands/*.ts`, validating arguments with `parse(GameNameSchema | TriesSchema, …)`, with reply texts exactly as in the specs (no "Requests left"), plus `src/commands/index.ts` registry Map (D5); verify `tsc --noEmit` and `biome check` pass
- [x] 5.3 Finish `src/bot.ts`: `loadConfig` first (print problems, `process.exit(1)`), `openGameStore(config.dbPath)`, `messageCreate` dispatcher (ignore bots, `/` prefix, case-insensitive name, ignore unknown, `UserError` → its message, other errors → log + generic message); verify running with no `DISCORD_TOKEN` prints an error naming it and exits non-zero
- [x] 5.4 Delete `bot.js`, `commands/*.js`, `utils/`; verify `git ls-files '*.js'` is empty and `bun run check` passes
- [x] 5.6 Move the `messageCreate` handler to `src/discord/dispatch.ts` and add `src/discord/dispatch.test.ts` running every Discord-facing scenario of the three specs through it with fake messages; verify `bun test` passes
- [x] 5.5 End-to-end in a test Discord channel with a real token: run every scenario in `specs/game-list`, `specs/game-picker` and the command/failure scenarios in `specs/bot-runtime` (`/LIST`, `/dance`, restart keeps lists); verify each reply matches the spec

## 6. Container and CI

- [x] 6.1 Rewrite `Dockerfile` per D10, with a comment showing `docker run -e DISCORD_TOKEN=… -v gamepicker-data:/data <image>`; update `.dockerignore` (add `data/`, `openspec/`, `.claude/`, `.github/`) and `.gitignore` (add `data/`); verify `docker build` succeeds
- [x] 6.2 Verify persistence in the container: run with a named volume, `/add Hades`, `docker rm -f` the container, start a new one with the same volume, `/list` still shows "Hades"; also verify the container started without `DISCORD_TOKEN` exits non-zero with the error
- [x] 6.3 Add the `checks` job to `.github/workflows/docker-build-and-publish.yaml` (D11) and `needs: checks` on the `docker` job; verify on the PR that `checks` runs green before `docker` starts and both architectures build

## Workflow follow-up

- Deploy per design.md Migration Plan (named volume at `/data`, drop `API_KEY`).
- Archive the change after it is merged and deployed.
