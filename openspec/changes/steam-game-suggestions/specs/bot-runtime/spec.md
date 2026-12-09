# Spec Delta

## ADDED Requirements

### Requirement: Storage is upgraded in place
When the bot starts with storage written by an older version, it SHALL upgrade that storage to the current format before handling commands, keeping every existing game, its channel, who added it and when. Games added before this change SHALL have no Steam app id. Upgrading SHALL be safe to repeat: starting again on already-upgraded storage SHALL change nothing.

#### Scenario: Upgrade a deployed database
- **GIVEN** storage from the previous version where channel A's list contains "Hades" then "Celeste"
- **WHEN** the new version starts on that storage
- **THEN** `/list` in channel A still shows "1. Hades" and "2. Celeste"
- **AND** both games have no Steam app id
- **AND** new games can be added with a Steam app id

#### Scenario: Restart after upgrade
- **GIVEN** storage that this version already upgraded
- **WHEN** the bot restarts
- **THEN** it starts normally and every game is unchanged
