# Spec Delta

## REMOVED Requirements

### Requirement: Monitor state
**Reason**: Maintenance no longer reads as up; replaced by "Monitor state and standby".
**Migration**: None; up, down and pending are unchanged.

## ADDED Requirements

### Requirement: Monitor state and standby
Each monitor's state SHALL be taken from its latest heartbeat: 0 down, 1 up, 2 pending, 3 (Kuma maintenance) standby. A monitor whose latest heartbeat is more than 10 minutes old SHALL be standby, since that is how a paused monitor appears. Any other value, or no heartbeat yet, SHALL be treated as pending.

#### Scenario: Maintenance reads as standby
- **WHEN** a monitor's latest heartbeat has status 3
- **THEN** the monitor is reported as standby

#### Scenario: Silent monitor
- **WHEN** a monitor's latest heartbeat is 11 minutes old
- **THEN** the monitor is reported as standby, since that heartbeat

#### Scenario: No heartbeat yet
- **WHEN** a monitor has no heartbeats
- **THEN** it is reported as pending with the message "No heartbeat yet"
