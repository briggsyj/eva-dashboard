# status-dashboard Specification

## Purpose

The single dashboard page: quicklinks that household members use to open services, and an at-a-glance view of whether those services and the machines behind them are healthy.

## Requirements

### Requirement: Overall state
The page SHALL derive one overall state from all monitors: down if any is down, otherwise degraded if any is pending, otherwise nominal.

#### Scenario: One down, one pending
- **WHEN** Immich is down and Mealie is pending
- **THEN** the overall state is down

### Requirement: Header
The header SHALL show the dashboard title, a countdown to the next status refresh, the local time, and a status plate reading NOMINAL, WARNING, ALERT, or LINK LOST when the status is stale.

#### Scenario: Degraded
- **WHEN** the overall state is degraded and the status is fresh
- **THEN** the status plate reads WARNING

### Requirement: Browser tab title
The browser tab title SHALL be prefixed with the number of down monitors while any are down.

#### Scenario: Two down
- **WHEN** two monitors are down
- **THEN** the tab title is `(2 DOWN) HOME // STATUS`

### Requirement: Verdict panel
The page SHALL show a verdict: "ALL NOMINAL", "DEGRADED", "N SERVICE(S) DOWN", or "STATUS UNKNOWN" when stale, with how many monitors are responding. A field graphic SHALL be calm when nominal and show a spread in proportion to the share of monitors affected.

#### Scenario: One of seventeen down
- **WHEN** 1 of 17 monitors is down and 1 is pending
- **THEN** the verdict reads "1 SERVICE DOWN" with "15 of 17 monitors responding"

### Requirement: Verdict tags and alarm
While fresh, the verdict SHALL tag up to four affected monitors by name, marked LOST (down) or SLOW (pending), and show an alarm plate: ALERT when any is down, CAUTION when only degraded. When stale it SHALL show NO LINK and no tags.

#### Scenario: Only degraded
- **WHEN** Mealie is pending and nothing is down
- **THEN** the verdict shows a SLOW tag for MEALIE and a CAUTION plate

### Requirement: Summary figures
Under the verdict the page SHALL show monitors up out of total, the average 24-hour uptime across monitors, and the median last response time of the monitored services that are not down.

#### Scenario: Figures
- **WHEN** 15 of 17 monitors are up
- **THEN** the ONLINE figure reads 15/17

### Requirement: Alert band
While the status is fresh and at least one monitor is down, the page SHALL show an emergency band naming the down monitors, for example "IMMICH DOWN". It SHALL not appear when nothing is down or when the status is stale.

#### Scenario: Nothing down
- **WHEN** all monitors are up or only degraded
- **THEN** no alert band is shown

### Requirement: Kuma incident notice
When Kuma's status page carries an incident, the page SHALL show it as a notice with its title and content.

#### Scenario: Incident posted
- **WHEN** Kuma has an incident titled "ISP outage"
- **THEN** a notice titled "ISP OUTAGE" is shown

### Requirement: Connector wall
The page SHALL show a connector wall with one bar per service tile (configured and unlisted), severed when that tile's monitor is down, with spare bars always seated and a count of seated bars. The whole wall SHALL fit its box without scrolling.

#### Scenario: One down
- **WHEN** one of the shown services is down
- **THEN** exactly one bar is severed and the count reads 94/95 SEATED

### Requirement: Outage timers
While fresh, the page SHALL show one timer per affected monitor, down ones first, counting hours, minutes and seconds since its current status began, with its name, the time it began, Kuma's message, its last 48 checks, 24-hour uptime and last ping. Timers SHALL stop at 9:59:59 and add "10H+".

#### Scenario: Down for seven minutes
- **WHEN** Immich has been down since 03:30 and the time is 03:37:05
- **THEN** a red timer reads 0:07:05 under DOWN FOR with "SINCE 03:30" and Immich's error

#### Scenario: Degraded
- **WHEN** Mealie is pending
- **THEN** a yellow timer reads DEGRADED FOR with Mealie's message and last ping

### Requirement: Quicklinks
The page SHALL list every configured service as a link tile in its group, in config order, showing its icon, name, description and a status lamp. Selecting a tile SHALL open the service's URL.

#### Scenario: Open a service
- **WHEN** a user selects the Frigate tile
- **THEN** the browser opens the Frigate URL from the config

### Requirement: Quicklink status
A tile's lamp and border SHALL reflect its monitor: up, DEGRADED, or DOWN (blinking, unless the user prefers reduced motion). A service with `monitor: false` SHALL show an empty lamp; one whose named monitor is not on the status page SHALL show NO MONITOR.

#### Scenario: Missing monitor
- **WHEN** a service has `monitor: "Actual Budget (web)"` and no such monitor is on the status page
- **THEN** its tile shows NO MONITOR

### Requirement: Unlisted monitors
Monitors on the status page that match no service, machine or internet monitor SHALL be shown in an UNLISTED group as tiles with status but no link.

#### Scenario: Extra Kuma monitor
- **WHEN** Kuma publishes a monitor "Backup job" that the config does not mention
- **THEN** it appears in UNLISTED with its status and is not a link

### Requirement: System section
When the config has an internet monitor or machines, the page SHALL show a SYSTEM section after the quicklinks.

#### Scenario: Neither configured
- **WHEN** the config has no `internet:` and no `hosts:`
- **THEN** no SYSTEM section is shown

### Requirement: Response time chart
The SYSTEM section SHALL chart each monitored service's last response time on a logarithmic scale, show the slowest service with its time, and list services with no reply (down).

#### Scenario: Slow service
- **WHEN** Mealie answered in 1840 ms and the rest under 100 ms
- **THEN** Mealie's column is highest and the chart reads SLOWEST MEALIE 1840MS

### Requirement: Internet latency panel
With an internet monitor, the page SHALL show its latest ping, the slow limit and the peak of recent pings, reading CLEAR, SLOW (over `warn_ms`) or NO REPLY (down). The waveform SHALL cross into its alert colour at the limit and stop when there is no reply.

#### Scenario: Slow
- **WHEN** `warn_ms` is 100 and the latest ping is 140 ms
- **THEN** the panel reads SLOW · OVER 100 MS and the waveform shows its alert colour

### Requirement: Machine load panels
The page SHALL chart CPU percent per machine over the recorded history with a 90% limit, show free disk space per machine against a 15% minimum, and show RAM use and network receive and send rates per machine.

#### Scenario: Too few samples
- **WHEN** fewer than two CPU samples exist
- **THEN** the CPU panel reads "WAITING FOR CPU SAMPLES…" in a framed box the size of the chart, so the SYSTEM section keeps its layout

#### Scenario: No Glances anywhere
- **WHEN** no machine has a `glances` address
- **THEN** the CPU panel reads "CPU // NO GLANCES DATA" in the same framed box

#### Scenario: No disk data
- **WHEN** no machine has a disk reading
- **THEN** the disk panel reads "DISK // NO GLANCES DATA"

### Requirement: Refresh
The page SHALL refresh status every `POLL_HEARTBEAT_MS` (default 30000 ms) and machine data every `POLL_SYSTEM_MS` (default 10000 ms), pause while the tab is hidden, and refresh on return when the last refresh is over 5 seconds old.

#### Scenario: Tab comes back
- **WHEN** the tab was hidden for a minute and becomes visible
- **THEN** the page refreshes at once rather than waiting for the next interval

### Requirement: Stale state
When Kuma is unreachable or the dashboard's own status request fails, the page SHALL show a warning naming which one failed, with the last good time, keep showing the last known data dimmed, and keep machine panels fed by Glances undimmed.

#### Scenario: Kuma down
- **WHEN** Kuma stops answering
- **THEN** a warning "UPTIME KUMA UNREACHABLE" says links still work, the verdict reads STATUS UNKNOWN, and quicklinks and the connector wall are dimmed

#### Scenario: Dashboard server down
- **WHEN** the browser cannot reach `/api/status`
- **THEN** the warning reads "DASHBOARD BACKEND UNREACHABLE" and the last data received stays on screen

### Requirement: Health endpoint
`GET /healthz` SHALL answer HTTP 200 with the body `ok`, whatever the state of Kuma or Glances.

#### Scenario: Health check
- **WHEN** a container health check requests `/healthz`
- **THEN** it receives HTTP 200 and `ok`

### Requirement: Machine map and clusters
The page SHALL show a map with the home network and one node per machine, each coloured by its Kuma monitor's state and showing CPU percent when known, with a verdict of ALL REACHABLE or the names of lost machines. Machines with a `group` SHALL be drawn together as a cluster labelled with the group, linked to the home network through the group's first machine; machines without a group SHALL link to the home network directly.

#### Scenario: Machine lost
- **WHEN** the monitor of the machine `storage` is down
- **THEN** the `storage` node shows failed and the map verdict reads STORAGE LOST

#### Scenario: Cluster
- **WHEN** `pve-1`, `pve-2` and `pve-3` have `group: proxmox` and `storage` has none
- **THEN** the map shows a frame labelled PROXMOX holding the three, HOME-NET links to `pve-1` and to `storage`, and `pve-1` links to `pve-2` and `pve-3`

### Requirement: Machine connections
On the machine map, a machine with `via` SHALL link to that machine instead of the home network. A machine that others reach through `via` SHALL be the hub of a cluster holding everything reached through it, labelled with its `group` or else its name. The home network node SHALL be labelled from `network`, and a selected machine SHALL show its `kind`.

#### Scenario: Via
- **WHEN** `network: GATEWAY`, `switch` has no `via`, and `pve-1` and `pve-2` have `via: switch`
- **THEN** the map shows a frame labelled SWITCH holding the three, GATEWAY links to `switch`, and `switch` links to `pve-1` and `pve-2`

### Requirement: Admin login
When `ADMIN_PASSWORD` is set, the top bar SHALL show a log-in button. The admin (`ADMIN_USER`, default `admin`) logs in with that user and password and stays signed in for 30 days through a signed, HTTP-only cookie; changing the password signs everyone out. Logged in, the bar shows ADMIN and a log-out button. Repeated failed attempts SHALL be throttled.

#### Scenario: Wrong password
- **WHEN** the password is wrong
- **THEN** the admin stays logged out and sees an error

#### Scenario: No password configured
- **WHEN** `ADMIN_PASSWORD` is unset
- **THEN** there is no log-in button and every service is shown

### Requirement: Internal services hidden
For anyone who is not logged in as admin, the server SHALL leave internal services, their status monitors and groups that become empty out of the page, `/api/status` and the 3D scenes, so status counts cover only what is shown. When UNLISTED is internal, the server SHALL also leave out every monitor that would appear under UNLISTED. Admins see them, with an INTERNAL tag on groups that are entirely internal, UNLISTED included.

#### Scenario: Visitor
- **WHEN** a visitor loads the page
- **THEN** no internal tile, group or monitor appears in the page or its data

#### Scenario: Admin
- **WHEN** the admin loads the page
- **THEN** internal tiles appear and fully internal groups carry an INTERNAL tag

#### Scenario: Unlisted internal
- **WHEN** `internal_groups: [Unlisted]` and a visitor loads the page
- **THEN** no UNLISTED group or its monitors appear in the page or its data, while the admin sees UNLISTED with an INTERNAL tag
