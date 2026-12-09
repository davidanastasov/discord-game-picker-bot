# Spec Delta

## ADDED Requirements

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

## MODIFIED Requirements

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

## REMOVED Requirements

### Requirement: Prefixed text commands
**Reason**: Discord's own slash-command menu intercepts messages that start with `/`, and reading them requires the privileged Message Content intent. Native slash commands replace them.
**Migration**: Run the same commands from Discord's `/` menu. Names and arguments are unchanged, and `/random`'s `N` becomes the optional `n` option.
