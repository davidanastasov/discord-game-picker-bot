# Spec Delta

## ADDED Requirements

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

## MODIFIED Requirements

### Requirement: List games
`/list` SHALL reply with the channel's games as a numbered list, one per line, in the order they were added. Each line SHALL show the game's name, the user who added it as a mention that does not notify them, and when it was added as a Discord timestamp that each viewer sees in their own time zone.

#### Scenario: List several games
- **GIVEN** user A added "Hades", then user B added "Celeste"
- **WHEN** a user sends `/list`
- **THEN** the first line starts with "1. Hades" and names user A and when Hades was added
- **AND** the second line starts with "2. Celeste" and names user B and when Celeste was added

#### Scenario: Listing does not notify the people who added games
- **GIVEN** user A added "Hades"
- **WHEN** a user sends `/list`
- **THEN** user A is shown as the one who added it
- **AND** user A does not receive a mention notification

#### Scenario: List an empty channel
- **WHEN** a user sends `/list` in a channel with no games
- **THEN** the bot replies with the error "No games added"
