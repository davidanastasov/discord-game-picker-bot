# Spec Delta

## ADDED Requirements

### Requirement: Pick reply previews the game
The `/random` reply SHALL keep its "Best of <N>" and "Picked: **<name>**" text. When the picked game has a Steam app id, the reply SHALL also show its Steam cover image and link the name to its Steam store page, as the `/add` preview does. Picking itself SHALL still happen locally; showing the preview SHALL NOT require a request to Steam.

#### Scenario: Picked Steam game
- **GIVEN** the list contains only "Hollow Knight", added from a Steam suggestion
- **WHEN** a user sends `/random`
- **THEN** the reply shows "Best of 1" and "Picked: **Hollow Knight**"
- **AND** it shows Hollow Knight's Steam cover image and a link to its store page

#### Scenario: Picked free-text game
- **GIVEN** the list contains only "Monopoly", added as free text
- **WHEN** a user sends `/random`
- **THEN** the reply shows "Best of 1" and "Picked: **Monopoly**" with no image or store link
