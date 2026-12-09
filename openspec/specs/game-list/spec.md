# game-list Specification

## Purpose

Lets members of a Discord channel maintain a shared list of candidate games that the picker chooses from, one list per channel.

## Requirements

### Requirement: Lists are scoped per channel
Each Discord text channel SHALL have its own independent game list. Commands SHALL read and change only the list of the channel they were sent in.

#### Scenario: Same game in two channels
- **GIVEN** channel A's list contains "Hades"
- **WHEN** a user sends `/add Hades` in channel B
- **THEN** the game is added to channel B's list
- **AND** channel A's list is unchanged

### Requirement: Add a game
`/add <name>` SHALL add the game to the channel's list and reply "Added <name> to the poll". The name is the text after the command, with surrounding whitespace removed.

#### Scenario: Add a new game
- **WHEN** a user sends `/add Hollow Knight` in a channel whose list does not contain it
- **THEN** "Hollow Knight" is added to the list
- **AND** the bot replies "Added Hollow Knight to the poll"

#### Scenario: Empty name is rejected
- **WHEN** a user sends `/add` with no name, or with only whitespace
- **THEN** nothing is added
- **AND** the bot replies with an error saying a game name is required

### Requirement: Game names are unique per channel, case-insensitively
A channel's list SHALL NOT contain two games whose names differ only by letter case, including non-ASCII letters.

#### Scenario: Duplicate with different case
- **GIVEN** the list contains "Hades"
- **WHEN** a user sends `/add hades`
- **THEN** nothing is added
- **AND** the bot replies with the error "Game already added"

#### Scenario: Duplicate with non-ASCII letters
- **GIVEN** the list contains "Ōkami"
- **WHEN** a user sends `/add ōKAMI`
- **THEN** the bot replies with the error "Game already added"

### Requirement: Game names are matched literally
Names given to `/add` and `/remove` SHALL be compared as plain text. Characters with special meaning in patterns (such as `.`, `*`, `+`, `(`, `[`) SHALL have no special meaning.

#### Scenario: Name with pattern characters can be added
- **WHEN** a user sends `/add C++`
- **THEN** "C++" is added and the bot replies "Added C++ to the poll"

#### Scenario: Pattern-like remove does not match other games
- **GIVEN** the list contains "Hades" and not ".*"
- **WHEN** a user sends `/remove .*`
- **THEN** no game is removed
- **AND** the bot replies with the error "Game not found"

### Requirement: Remove a game
`/remove <name>` SHALL remove the game whose name matches case-insensitively and reply "<name> has been removed".

#### Scenario: Remove an existing game
- **GIVEN** the list contains "Hades"
- **WHEN** a user sends `/remove HADES`
- **THEN** "Hades" is removed from the list
- **AND** the bot replies "HADES has been removed"

#### Scenario: Remove a missing game
- **WHEN** a user sends `/remove Celeste` and the list does not contain it
- **THEN** the list is unchanged
- **AND** the bot replies with the error "Game not found"

### Requirement: List games
`/list` SHALL reply with the channel's games as a numbered list (`1. <name>`, one per line), in the order they were added.

#### Scenario: List several games
- **GIVEN** "Hades" then "Celeste" were added
- **WHEN** a user sends `/list`
- **THEN** the bot replies with "1. Hades" and "2. Celeste" on separate lines

#### Scenario: List an empty channel
- **WHEN** a user sends `/list` in a channel with no games
- **THEN** the bot replies with the error "No games added"

### Requirement: Clear all games
`/clear` SHALL remove every game from the channel's list and reply "Removed <n> game!" when n is 1, and "Removed <n> games!" otherwise.

#### Scenario: Clear a list with several games
- **GIVEN** the list contains 3 games
- **WHEN** a user sends `/clear`
- **THEN** the list is empty
- **AND** the bot replies "Removed 3 games!"

#### Scenario: Clear an empty list
- **WHEN** a user sends `/clear` in a channel with no games
- **THEN** the bot replies "Removed 0 games!"
