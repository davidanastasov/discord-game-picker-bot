# game-suggestions Specification

## Purpose

Suggests real game names from the Steam store while a user types a game name for `/add`, so games are spelled consistently and carry a Steam app id that other replies can use for images.

## Requirements

### Requirement: Suggest Steam games while typing
While a user types `/add`'s name option, the bot SHALL suggest Steam store games whose names match the typed text, in Steam's relevance order. Each suggestion SHALL show the game's Steam name, at most 25 suggestions SHALL be shown, and partial words SHALL match.

#### Scenario: Partial name
- **WHEN** a user types "hollow kn" into `/add`'s name option
- **THEN** the suggestions include "Hollow Knight"

#### Scenario: Nothing typed yet
- **WHEN** the name option is empty or only whitespace
- **THEN** the bot shows no suggestions and makes no Steam request

### Requirement: Soundtracks and DLC are not suggested
Suggestions SHALL leave out Steam entries whose names mark them as a soundtrack or DLC: names containing the word "Soundtrack", "OST" or "DLC", case-insensitively.

#### Scenario: Soundtrack and DLC filtered
- **GIVEN** Steam's matches for "baldur" include "Baldur's Gate 3", "Baldur's Gate 3 - Digital Deluxe Edition DLC" and "Baldur's Gate: Enhanced Edition Official Soundtrack"
- **WHEN** a user types "baldur"
- **THEN** "Baldur's Gate 3" is suggested
- **AND** the DLC and the soundtrack are not

### Requirement: Choosing a suggestion adds the Steam game
When a user submits `/add` with a suggestion they chose, the game SHALL be added under its Steam name, together with its Steam app id. Duplicate and empty-name rules apply to that name as for any other.

#### Scenario: Chosen suggestion
- **WHEN** a user chooses the suggestion "Hollow Knight" and submits `/add`
- **THEN** "Hollow Knight" is added with Steam app id 367520
- **AND** the bot replies "Added Hollow Knight to the poll"

#### Scenario: Chosen suggestion already on the list
- **GIVEN** the list contains "hollow knight", added as free text
- **WHEN** a user chooses the suggestion "Hollow Knight" and submits `/add`
- **THEN** nothing is added
- **AND** the bot replies with the error "Game already added"

### Requirement: Free text is still accepted
A user SHALL be able to submit `/add` with text that is not one of the suggestions. That text SHALL be added as typed, as today, with no Steam app id.

#### Scenario: Game not on Steam
- **WHEN** a user types "Monopoly" and submits `/add` without choosing a suggestion
- **THEN** "Monopoly" is added with no Steam app id
- **AND** the bot replies "Added Monopoly to the poll"

### Requirement: Steam outages do not block adding
Suggestions SHALL be best-effort. If Steam is slow or unreachable, the bot SHALL show no suggestions instead of an error, and free-text `/add` SHALL keep working. If a chosen suggestion's name cannot be resolved, the bot SHALL reply with an error asking the user to try again, and add nothing.

#### Scenario: Steam unreachable while typing
- **GIVEN** Steam does not answer in time
- **WHEN** a user types into `/add`'s name option
- **THEN** no suggestions are shown
- **AND** submitting free text still adds the game

#### Scenario: Chosen game cannot be resolved
- **GIVEN** the bot no longer knows the chosen suggestion's name and Steam is unreachable
- **WHEN** the user submits `/add`
- **THEN** nothing is added
- **AND** the bot replies with an error asking the user to try again
