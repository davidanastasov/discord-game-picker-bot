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

### Requirement: Native slash commands
The bot SHALL register its commands with Discord as slash commands every time it starts, replacing any it registered before. Each command and each of its options SHALL have a description that Discord's command menu shows. The commands SHALL be usable in server text channels and in direct messages with the bot.

#### Scenario: Commands are listed with descriptions
- **GIVEN** the bot is running and is in the server
- **WHEN** a user types `/` in a channel
- **THEN** Discord's command menu lists `add`, `remove`, `list`, `clear` and `random`, each with its description

#### Scenario: Registered commands follow the running version
- **GIVEN** an earlier version of the bot registered a command that the current version no longer has
- **WHEN** the current version starts
- **THEN** that command is no longer offered in Discord's command menu

#### Scenario: Commands work in a DM
- **WHEN** a user runs `/add Hades` in a direct message with the bot
- **THEN** "Hades" is added to that DM's list
- **AND** the bot replies "Added Hades to the poll"

### Requirement: Message content is not read
The bot SHALL NOT read the text of chat messages and SHALL NOT need Discord's Message Content intent. A plain chat message is never treated as a command.

#### Scenario: Plain message that looks like a command
- **WHEN** a user sends a plain chat message whose text is `/list`, without using Discord's command menu
- **THEN** the bot does not reply

#### Scenario: Message Content intent turned off
- **GIVEN** the Message Content intent is turned off for the bot in the Developer Portal
- **WHEN** a user runs `/list` in a channel with games
- **THEN** the bot replies with the list

### Requirement: Failures are reported and survived
When a command fails, the bot SHALL reply with an error message (red embed) that only the user who ran the command can see, and SHALL keep running. User-facing errors show their message. Unexpected errors show a generic message and are logged.

#### Scenario: Unexpected storage error
- **GIVEN** reading the storage fails while handling `/list`
- **WHEN** a user sends `/list`
- **THEN** the bot replies with a generic error message
- **AND** the error is logged
- **AND** the bot continues to handle later commands

#### Scenario: Error is visible only to the invoking user
- **WHEN** a user runs `/remove Celeste` and the list does not contain it
- **THEN** the "Game not found" reply is shown only to that user, not to the rest of the channel

### Requirement: Storage is upgraded in place
When the bot starts with storage written by an older version, it SHALL upgrade that storage to the current format before handling commands, keeping every existing game, its channel, who added it and when. Games added before this change SHALL have no Steam app id. Upgrading SHALL be safe to repeat: starting again on already-upgraded storage SHALL change nothing.

#### Scenario: Upgrade a deployed database
- **GIVEN** storage from the previous version where channel A's list contains "Hades" then "Celeste"
- **WHEN** the new version starts on that storage
- **THEN** `/list` in channel A still shows "1. Hades" and "2. Celeste"
- **AND** both games have no Steam app id
- **AND** new games can be added with a Steam app id

#### Scenario: Restart after upgrade
- **GIVEN** storage that this version already upgraded
- **WHEN** the bot restarts
- **THEN** it starts normally and every game is unchanged
