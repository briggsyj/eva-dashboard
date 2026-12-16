# Spec Delta

## REMOVED Requirements

### Requirement: Monitor state
**Reason**: Maintenance no longer reads as up; replaced by "Monitor state and standby".
**Migration**: None; up, down and pending are unchanged.

## ADDED Requirements

### Requirement: Monitor state and standby
Each monitor's state SHALL be taken from its latest heartbeat: 0 down, 1 up, 2 pending, 3 (Kuma maintenance) standby. A monitor whose latest heartbeat is more than 10 minutes old SHALL be standby, since that is how a paused monitor appears. A monitor with no heartbeats at all SHALL also be standby. A standby monitor that went quiet SHALL report the state of its last heartbeat, so a planned outage still shows it was down. Any other status value SHALL be treated as pending.

#### Scenario: Maintenance reads as standby
- **WHEN** a monitor's latest heartbeat has status 3
- **THEN** the monitor is reported as standby

#### Scenario: Silent monitor
- **WHEN** a monitor's latest heartbeat is 11 minutes old
- **THEN** the monitor is reported as standby, since that heartbeat

#### Scenario: No heartbeats
- **WHEN** a monitor has no heartbeats, as when it was paused before its first check
- **THEN** it is reported as standby with the message "No heartbeats (paused?)"

#### Scenario: Paused after going down
- **WHEN** a monitor's last heartbeat is down and 30 minutes old
- **THEN** it is reported as standby, with its last heartbeat's state down
