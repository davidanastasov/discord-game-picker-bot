# Proposal

## Why

The bot runs on Node 14 (end-of-life) with dependencies that are unmaintained (`nedb`) or won't survive a Node upgrade, and its game lists live inside the container, so every redeploy wipes them. It also leans on random.org (API key, network call, quota) for something a local secure RNG does fine, and has several input-handling bugs. Since modernizing touches every file anyway, this is the moment to fix the bugs and write down how the bot is supposed to behave.

## What Changes

- Move the runtime from Node 14 + yarn to Bun, with TypeScript, ES modules (`import`), and Biome for linting/formatting.
- Upgrade discord.js from v12 to v14 and keep the existing `/`-prefixed text commands (`/add`, `/remove`, `/list`, `/clear`, `/random`) working the same.
- Replace `nedb` with SQLite in a file at a configurable path, and declare a Docker volume so game lists survive restarts and redeploys.
- Replace random.org with a local cryptographically secure RNG. **BREAKING**: the `API_KEY` env var is no longer used, and the `/random` reply drops its "Requests left" line.
- Drop `axios`, `dotenv` and `nedb`, leaving `discord.js` and `valibot` as the only runtime dependencies.
- Add Valibot for input validation, used for startup config now and for command arguments, so future commands only need to declare a schema.
- Organize `src/` by responsibility (`config/`, `commands/`, `games/`, `discord/`, `shared/`), keeping `src/bot.ts` as the entry point.
- Validate environment configuration at startup, and exit with a clear message before connecting to Discord if it is invalid.
- Fix the input bugs:
  - Game names are matched literally, not as regex, so `/add C++` works and `/remove .*` no longer deletes an arbitrary game.
  - `/add` with an empty name is rejected.
  - `/random` works with a single game.
  - `/random N` validates N as an integer in a bounded range.
  - Ties in best-of-N are broken randomly instead of favoring the earliest-added game.
- Update the Docker image (`oven/bun` base, data volume, non-root) and add lint/typecheck/test checks to CI before the image build.
- Out of scope: Discord application (slash) commands, new features, migrating old `nedb` data (it was never persisted).

## Capabilities

### New Capabilities

- `game-list`: Per-channel list of games: adding, removing, listing and clearing, including name matching and validation rules.
- `game-picker`: Picking a game from a channel's list with `/random [N]` ("best of N" draws), including input bounds, tie-breaking and randomness source.
- `bot-runtime`: How the bot starts and receives commands: startup config validation, command prefix handling, error replies, and persistence of lists across restarts.

### Modified Capabilities

_None. There are no existing specs._

## Impact

- **Code**: every source file is rewritten. `bot.js`, `commands/*.js` and `utils/*.js` become TypeScript under `src/` (entry point `src/bot.ts`, modules grouped under `config/`, `commands/`, `games/`, `discord/` and `shared/`), and `utils/randomGame.js` is deleted.
- **Dependencies**: removed `axios`, `dotenv`, `nedb`, `nodemon`-based start script, and `yarn.lock`. Added `discord.js@14` and `valibot`. New dev dependencies: `@biomejs/biome`, `typescript`, `@types/bun`.
- **Configuration**: `API_KEY` removed, `DB_PATH` added (optional), `DISCORD_TOKEN` now validated.
- **Discord application**: the bot's Message Content privileged intent must be enabled in the developer portal (required by discord.js v14 to read command text).
- **Deployment**: new base image, and a `/data` volume must be mounted (named volume) for lists to persist across container re-creation.
- **CI**: `.github/workflows/docker-build-and-publish.yaml` gains a checks job that the image build depends on.
