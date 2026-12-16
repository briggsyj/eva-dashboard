# Spec Delta

## MODIFIED Requirements

### Requirement: Verdict tags and alarm
While fresh, the verdict SHALL tag up to four affected monitors by name, marked LOST (down) or STANDBY (pending, which includes paused), and show an alarm plate: ALERT when any is down, CAUTION when only degraded. When stale it SHALL show NO LINK and no tags.

#### Scenario: Only degraded
- **WHEN** Mealie is pending and nothing is down
- **THEN** the verdict shows a STANDBY tag for MEALIE and a CAUTION plate
