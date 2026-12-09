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

### Requirement: Game names are shown literally
Wherever the bot shows a game name in a reply, Discord formatting characters in the name (such as `*`, `_`, `~`, `` ` ``, `|`, `#` and `[`) SHALL be shown as typed, not applied as formatting.

#### Scenario: Name with formatting characters
- **GIVEN** the list contains "**Hades**" and "_x_"
- **WHEN** a user sends `/list`
- **THEN** the reply shows "**Hades**" and "_x_" with their asterisks and underscores, not as bold or italic text

#### Scenario: Picked name with formatting characters
- **GIVEN** the list contains only "*Celeste*"
- **WHEN** a user runs `/random`
- **THEN** the reply shows the picked name as "*Celeste*", in bold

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

### Requirement: Remove suggests stored games
While a user types the game name for `/remove`, Discord SHALL show the channel's stored games whose names contain the typed text, case-insensitively, in the order they were added. It SHALL show at most 25 games. Picking a suggestion fills in that game's name. A typed name that is not suggested SHALL still be accepted and handled as in "Remove a game".

#### Scenario: Suggestions before typing
- **GIVEN** the list contains "Hades" then "Celeste"
- **WHEN** a user starts `/remove` and has not typed a name yet
- **THEN** "Hades" and "Celeste" are suggested, in that order

#### Scenario: Suggestions narrow as the user types
- **GIVEN** the list contains "Hades", "Half-Life" and "Celeste"
- **WHEN** a user types `ha` as the name for `/remove`
- **THEN** "Hades" and "Half-Life" are suggested and "Celeste" is not

#### Scenario: Suggestions come only from this channel
- **GIVEN** channel A's list contains "Hades" and channel B's list is empty
- **WHEN** a user starts `/remove` in channel B
- **THEN** no games are suggested

#### Scenario: More than 25 matches
- **GIVEN** the list contains 30 games
- **WHEN** a user starts `/remove` without typing a name
- **THEN** the first 25 games, in the order they were added, are suggested

### Requirement: List games
`/list` SHALL reply with the channel's games in the order they were added, under the heading "Games on this list (<n>)". Each game SHALL show its name, the user who added it as a mention that does not notify them, and when it was added as a Discord timestamp that each viewer sees in their own time zone.

#### Scenario: List several games
- **GIVEN** user A added "Hades", then user B added "Celeste"
- **WHEN** a user sends `/list`
- **THEN** the reply is headed "Games on this list (2)"
- **AND** "Hades" is shown first, naming user A and when Hades was added
- **AND** "Celeste" is shown second, naming user B and when Celeste was added

#### Scenario: Listing does not notify the people who added games
- **GIVEN** user A added "Hades"
- **WHEN** a user sends `/list`
- **THEN** user A is shown as the one who added it
- **AND** user A does not receive a mention notification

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

### Requirement: Add reply previews the game
The `/add` success reply SHALL keep the text "Added <name> to the poll" and name the user who added the game. When the game has a Steam app id, the reply SHALL also show the game's Steam cover image and link the name to its Steam store page. Games without an app id SHALL get the same reply without image or link.

#### Scenario: Steam game preview
- **WHEN** a user adds "Hollow Knight" by choosing its suggestion
- **THEN** the reply says "Added Hollow Knight to the poll"
- **AND** it shows Hollow Knight's Steam cover image
- **AND** the name links to https://store.steampowered.com/app/367520
- **AND** it names the user who added it

#### Scenario: Free-text game
- **WHEN** a user adds "Monopoly" as free text
- **THEN** the reply says "Added Monopoly to the poll" and names the user who added it
- **AND** it shows no image or store link

### Requirement: Listed games are shown as rows with covers
`/list` SHALL show each of the first 12 games as its own row: the name in bold on the first line, when it was added in small text on the second, and "By <who>" in small text on the third. Rows are not numbered. A row for a game with a Steam app id SHALL show the game's Steam cover as a small image beside the text, with the game's name as its alt text. A game without an app id SHALL get the same row without an image.

#### Scenario: Steam game and typed game
- **GIVEN** "Hollow Knight" was added from a Steam suggestion, then "Monopoly" was typed by hand
- **WHEN** a user sends `/list`
- **THEN** the "Hollow Knight" row shows Hollow Knight's Steam cover beside its text
- **AND** the "Monopoly" row shows no image

### Requirement: Games after the twelfth are listed as text
When a channel's list has more than 12 games, `/list` SHALL show the first 12 as rows and the rest, in order, as one compact text line each ("<name> (<who> · <when>)"), under the text "...and <m> more", where m is the number of games not shown as rows. Every game on the list SHALL appear in the reply.

#### Scenario: Fifteen games
- **GIVEN** the list contains 15 games
- **WHEN** a user sends `/list`
- **THEN** games 1 to 12 are shown as rows
- **AND** the reply says "...and 3 more" and then lists games 13, 14 and 15 as text lines, without images

#### Scenario: Exactly twelve games
- **GIVEN** the list contains 12 games
- **WHEN** a user sends `/list`
- **THEN** all 12 are shown as rows and there is no "...and" line
