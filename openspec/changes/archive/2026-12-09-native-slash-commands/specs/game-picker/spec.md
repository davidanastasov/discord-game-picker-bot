# Spec Delta

## MODIFIED Requirements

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
