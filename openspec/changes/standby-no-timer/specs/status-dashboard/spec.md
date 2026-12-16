## MODIFIED Requirements

### Requirement: Outage timers
While fresh, the page SHALL show one timer per monitor that is down or pending, down ones first, counting hours, minutes and seconds since its current status began, with its name, the time it began, Kuma's message, its last 48 checks, 24-hour uptime and last ping. Timers SHALL stop at 9:59:59 and add "10H+". A monitor on standby SHALL NOT get a timer.

#### Scenario: Down for seven minutes
- **WHEN** Immich has been down since 03:30 and the time is 03:37:05
- **THEN** a red timer reads 0:07:05 under DOWN FOR with "SINCE 03:30" and Immich's error

#### Scenario: Degraded
- **WHEN** Mealie is pending
- **THEN** a yellow timer reads PENDING FOR with Mealie's message and last ping

#### Scenario: Standby gets no timer
- **WHEN** Paperless-ngx has been paused in Kuma for three days
- **THEN** no timer is shown for it, and its tile reads STANDBY
