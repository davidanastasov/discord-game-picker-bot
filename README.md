# discord-game-picker-bot

A Discord bot that helps a group decide what to play. Add games to a list, then let the bot pick one at random. Each channel (and each DM) has its own list, stored in a local SQLite database.

Built with Bun, TypeScript and discord.js v14.

## Commands

Commands are plain messages starting with `/`. They are not registered Discord slash commands.

| Command               | What it does                                                                                       |
| --------------------- | -------------------------------------------------------------------------------------------------- |
| `/add <game name>`    | Add a game to this channel's list                                                                  |
| `/remove <game name>` | Remove a game from the list                                                                        |
| `/list`               | Show every game on the list                                                                        |
| `/clear`              | Remove every game from the list                                                                    |
| `/random [N]`         | Pick a game. With `N` (1–100), draw `N` times and return the game drawn most often. Defaults to 1. |

## Configuration

| Variable        | Required | Default                                        | Description                                 |
| --------------- | -------- | ---------------------------------------------- | ------------------------------------------- |
| `DISCORD_TOKEN` | yes      | —                                              | Bot token from the Discord Developer Portal |
| `DB_PATH`       | no       | `./data/games.db` (`/data/games.db` in Docker) | Where the SQLite database is stored         |

The bot exits at startup with a list of problems if the configuration is invalid.

In the Developer Portal, turn on the **Message Content Intent** for the bot. Without it the bot can't read commands.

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
