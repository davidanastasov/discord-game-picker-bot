# bot-runtime Specification

## Purpose

Defines how the bot starts, how it recognizes commands in chat, how failures are reported, and that game lists outlive the process.

## Requirements

### Requirement: Configuration is validated at startup
Before connecting to Discord, the bot SHALL check its configuration. If `DISCORD_TOKEN` is missing or empty, the bot SHALL print an error naming that variable and exit with a non-zero status.

#### Scenario: Missing token
- **WHEN** the bot starts without `DISCORD_TOKEN` set
- **THEN** it prints an error naming `DISCORD_TOKEN`
- **AND** exits with a non-zero status without attempting to connect

#### Scenario: Valid configuration
- **WHEN** the bot starts with a non-empty `DISCORD_TOKEN`
- **THEN** it connects to Discord and logs the account it is logged in as

### Requirement: Storage location is configurable
The game-list storage file SHALL be located at `DB_PATH` when set, and at a default path otherwise. Missing parent directories SHALL be created.

#### Scenario: Custom storage path
- **WHEN** the bot starts with `DB_PATH=/data/games.db` and `/data` exists but the file does not
- **THEN** the storage file is created at `/data/games.db`

### Requirement: Game lists persist across restarts
Game lists SHALL survive restarting the bot process. In the container image, the storage SHALL live on a declared volume, so a re-created container that mounts the same volume keeps its lists.

#### Scenario: Restart keeps lists
- **GIVEN** a channel's list contains "Hades"
- **WHEN** the bot is stopped and started again with the same storage
- **THEN** `/list` in that channel still shows "Hades"

#### Scenario: Container re-created with same volume
- **GIVEN** the bot runs in a container with a named volume mounted at the data directory, and a channel's list contains "Hades"
- **WHEN** the container is removed and a new one is started from the image with the same volume
- **THEN** `/list` in that channel still shows "Hades"

### Requirement: Prefixed text commands
The bot SHALL treat a message as a command when it starts with `/` and was not sent by a bot. The word after `/` is the command name, matched case-insensitively. The remaining space-separated words are its arguments. Unknown command names SHALL be ignored without a reply.

#### Scenario: Command name in different case
- **WHEN** a user sends `/LIST`
- **THEN** the bot handles it as `/list`

#### Scenario: Message from a bot
- **WHEN** another bot sends `/list`
- **THEN** the bot does not reply

#### Scenario: Unknown command
- **WHEN** a user sends `/dance`
- **THEN** the bot does not reply

### Requirement: Failures are reported and survived
When a command fails, the bot SHALL reply with an error message (red embed) and SHALL keep running. User-facing errors show their message. Unexpected errors show a generic message and are logged.

#### Scenario: Unexpected storage error
- **GIVEN** reading the storage fails while handling `/list`
- **WHEN** a user sends `/list`
- **THEN** the bot replies with a generic error message
- **AND** the error is logged
- **AND** the bot continues to handle later commands
