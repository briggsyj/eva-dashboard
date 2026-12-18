# Spec Delta

## MODIFIED Requirements

### Requirement: Verdict tags and alarm
While fresh, the verdict SHALL tag up to four affected monitors by name, marked LOST (down), PENDING (pending) or STANDBY (standby), and show an alarm plate: ALERT when any is down, otherwise PENDING when any is pending, otherwise STANDBY when any is on standby. When stale it SHALL show NO LINK and no tags.

#### Scenario: Only degraded
- **WHEN** Mealie is pending and nothing is down
- **THEN** the verdict shows a PENDING tag for MEALIE and a PENDING plate

#### Scenario: Paused after going down
- **WHEN** Chaptarr was paused in Kuma after a failed check
- **THEN** its verdict tag reads STANDBY and its tile reads STANDBY, never STANDBY · DOWN
