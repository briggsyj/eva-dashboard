# Design

`BeatStatus` gains 3 = standby. `parseHeartbeats` keeps Kuma's 3 instead of mapping it to up, and, given the current time, reports a monitor whose last heartbeat is older than `QUIET_MS` (10 minutes) as standby, with the streak starting at that last heartbeat and the message "No heartbeat since HH:MM UTC (paused?)". Tests pass no time, so fixtures are read as they are.

`Overall` becomes nominal | standby | pending | down. The header plate is a lookup per overall state; standby uses the neutral tone.

## Open Questions

- A monitor with a check interval over 10 minutes will read as standby between checks. None of John's do; make the threshold configurable if that changes.
