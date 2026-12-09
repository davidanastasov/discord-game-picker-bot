# game-picker Specification

## Purpose

Picks a game from a channel's list fairly and unpredictably, optionally as a "best of N" draw, so the group doesn't have to decide.

## Requirements

### Requirement: Best-of-N pick
`/random [N]` SHALL make N independent, uniformly random draws (with replacement) from the channel's list and pick the game drawn most often. N defaults to 1. The reply SHALL show "Best of <N>" and "Picked: **<name>**".

#### Scenario: Default single draw
- **GIVEN** the list contains "Hades" and "Celeste"
- **WHEN** a user sends `/random`
- **THEN** the bot replies with "Best of 1" and "Picked: **Hades**" or "Picked: **Celeste**"

#### Scenario: Best of several
- **GIVEN** the list contains at least two games
- **WHEN** a user sends `/random 5`
- **THEN** the bot replies with "Best of 5" and the game that received the most of the 5 draws

### Requirement: N is validated
N SHALL be an optional whole-number option of `/random` limited to 1 to 100 inclusive, and Discord's command menu SHALL show that range. A value outside it SHALL NOT be sent to the bot, and no pick is made.

#### Scenario: Out-of-range N
- **WHEN** a user enters 0 or 101 as N for `/random`
- **THEN** Discord does not send the command
- **AND** no game is picked

#### Scenario: Non-numeric N
- **WHEN** a user enters `abc` or `2.5` as N for `/random`
- **THEN** Discord does not send the command
- **AND** no game is picked

#### Scenario: N omitted
- **GIVEN** the list contains "Hades"
- **WHEN** a user runs `/random` without N
- **THEN** the bot replies with "Best of 1" and "Picked: **Hades**"

### Requirement: Works with any non-empty list
A pick SHALL succeed whenever the channel's list has at least one game.

#### Scenario: Single game
- **GIVEN** the list contains only "Hades"
- **WHEN** a user sends `/random 3`
- **THEN** the bot replies with "Picked: **Hades**"

#### Scenario: Empty list
- **WHEN** a user sends `/random` in a channel with no games
- **THEN** the bot replies with the error "No games added"

### Requirement: Ties are broken randomly
When several games share the highest draw count, the pick SHALL be chosen uniformly at random among them, not by list position.

#### Scenario: Tied draw counts
- **GIVEN** a best-of-2 draw where "Hades" and "Celeste" each received one draw
- **WHEN** the pick is made
- **THEN** each of the two has an equal chance of being picked

### Requirement: Local secure randomness
Draws SHALL come from a cryptographically secure random source in the bot process. Picking SHALL NOT need an external service or API key.

#### Scenario: No random-service configuration
- **GIVEN** the bot is configured with only a Discord token
- **WHEN** a user sends `/random`
- **THEN** a game is picked
- **AND** the reply contains no request-quota information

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
