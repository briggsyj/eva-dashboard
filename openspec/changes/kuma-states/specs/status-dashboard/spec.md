# Spec Delta

## MODIFIED Requirements

### Requirement: Overall state
The page SHALL derive one overall state from all monitors: down if any is down, otherwise pending if any is pending, otherwise standby if any is on standby, otherwise nominal.

#### Scenario: One down, one pending
- **WHEN** Immich is down and Mealie is pending
- **THEN** the overall state is down

#### Scenario: Only standby
- **WHEN** Nextcloud is on standby and every other monitor is up
- **THEN** the overall state is standby

### Requirement: Header
The header SHALL show the dashboard title, a countdown to the next status refresh, the local time, and a status plate reading NOMINAL, PENDING, STANDBY, ALERT, or LINK LOST when the status is stale.

#### Scenario: Degraded
- **WHEN** the overall state is pending and the status is fresh
- **THEN** the status plate reads PENDING

### Requirement: Verdict panel
The page SHALL show a verdict: "ALL NOMINAL", "N ON STANDBY", "N PENDING", "N SERVICE(S) DOWN", or "STATUS UNKNOWN" when stale, with how many monitors are responding. A field graphic SHALL be calm when nominal and show a spread in proportion to the share of monitors down or pending; standby SHALL leave it calm.

#### Scenario: One of seventeen down
- **WHEN** 1 of 17 monitors is down and 1 is pending
- **THEN** the verdict reads "1 SERVICE DOWN" with "15 of 17 monitors responding"

### Requirement: Verdict tags and alarm
While fresh, the verdict SHALL tag up to four affected monitors by name, marked LOST (down), PENDING (pending), STANDBY (standby) or STANDBY·DOWN (standby after its last check failed: planned downtime), and show an alarm plate: ALERT when any is down, otherwise PENDING when any is pending, otherwise STANDBY when any is on standby. When stale it SHALL show NO LINK and no tags.

#### Scenario: Only degraded
- **WHEN** Mealie is pending and nothing is down
- **THEN** the verdict shows a PENDING tag for MEALIE and a PENDING plate

### Requirement: Outage timers
While fresh, the page SHALL show one timer per monitor that is down, pending or on standby, in that order, counting hours, minutes and seconds since its current status began, with its name, the time it began, Kuma's message, its last 48 checks, 24-hour uptime and last ping. Timers SHALL stop at 9:59:59 and add "10H+".

#### Scenario: Down for seven minutes
- **WHEN** Immich has been down since 03:30 and the time is 03:37:05
- **THEN** a red timer reads 0:07:05 under DOWN FOR with "SINCE 03:30" and Immich's error

#### Scenario: Degraded
- **WHEN** Mealie is pending
- **THEN** a yellow timer reads PENDING FOR with Mealie's message and last ping

#### Scenario: Standby
- **WHEN** Paperless-ngx is in Kuma maintenance
- **THEN** a timer reads STANDBY FOR with MAINTENANCE OR PAUSED

### Requirement: Quicklink status
A tile's lamp and border SHALL reflect its monitor: up, PENDING, STANDBY (grey), or DOWN (blinking, unless the user prefers reduced motion). A service with `monitor: false` SHALL show an empty lamp; one whose named monitor is not on the status page SHALL show NO MONITOR.

#### Scenario: Missing monitor
- **WHEN** a service has `monitor: "Actual Budget (web)"` and no such monitor is on the status page
- **THEN** its tile shows NO MONITOR
