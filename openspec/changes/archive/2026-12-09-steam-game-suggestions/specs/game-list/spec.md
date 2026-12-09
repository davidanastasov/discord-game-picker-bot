# Spec Delta

## ADDED Requirements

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
