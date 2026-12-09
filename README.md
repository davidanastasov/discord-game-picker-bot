# discord-game-picker-bot

A Discord bot that helps a group decide what to play. Add games to a list, then let the bot pick one at random. Each channel (and each DM) has its own list, stored in a local SQLite database.

Built with Bun, TypeScript and discord.js v14.

## Commands

The bot registers Discord slash commands when it starts, so they show up in Discord's `/` menu with their descriptions. They work in server channels and in DMs with the bot.

| Command          | What it does                                                                                       |
| ---------------- | -------------------------------------------------------------------------------------------------- |
| `/add <name>`    | Add a game to this channel's list. Suggests Steam games as you type; any other name works too.     |
| `/remove <name>` | Remove a game from the list. Suggests this channel's games as you type.                            |
| `/list`          | Show every game on the list, with who added it and when, and covers for Steam games                |
| `/clear`         | Remove every game from the list                                                                    |
| `/random [n]`    | Pick a game. With `n` (1–100), draw `n` times and return the game drawn most often. Defaults to 1. |

Errors are shown only to the person who ran the command.

`/add` suggestions come from the Steam store's public search, with no API key. Soundtracks and DLC are left out. A game picked from the suggestions shows its Steam cover and store link when it is added, when `/random` picks it, and beside its row in `/list`. `/list` shows the first 12 games as rows and any further games as plain lines. If Steam is unreachable, no suggestions appear and typed names still work.

## Configuration

| Variable        | Required | Default                                        | Description                                 |
| --------------- | -------- | ---------------------------------------------- | ------------------------------------------- |
| `DISCORD_TOKEN` | yes      | —                                              | Bot token from the Discord Developer Portal |
| `DB_PATH`       | no       | `./data/games.db` (`/data/games.db` in Docker) | Where the SQLite database is stored         |

The bot exits at startup with a list of problems if the configuration is invalid.

Invite the bot with the `bot` and `applications.commands` scopes.

## Running

### Docker Compose

```yaml
services:
  bot:
    image: ghcr.io/davidanastasov/discord-game-picker-bot:latest
    container_name: discord-game-picker-bot
    restart: unless-stopped
    environment:
      - DISCORD_TOKEN=${DISCORD_TOKEN}
    volumes:
      - bot-data:/data

volumes:
  bot-data:
```

Put `DISCORD_TOKEN=...` in a `.env` file next to `docker-compose.yml`, then run `docker compose up -d`. The volume keeps the game lists when the container is recreated.

### Locally

Requires [Bun](https://bun.sh).

```sh
bun install
cp .env.example .env   # then set DISCORD_TOKEN
bun start              # or `bun dev` to restart on file changes
```

## Development

```sh
bun run check   # Biome lint + type-check
bun test
```
