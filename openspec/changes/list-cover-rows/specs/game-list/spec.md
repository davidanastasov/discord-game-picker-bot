# Spec Delta

## MODIFIED Requirements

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

## ADDED Requirements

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
