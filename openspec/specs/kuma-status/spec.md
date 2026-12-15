# kuma-status Specification

## Purpose

Supplies the status of every monitored service and machine by reading Uptime Kuma's public status page on the server, so the browser never talks to Kuma and a Kuma outage never blanks the dashboard.

## Requirements

### Requirement: Kuma source
The server SHALL read only Kuma's public status-page endpoints, `/api/status-page/<slug>` and `/api/status-page/heartbeat/<slug>`, at the base URL `KUMA_URL` (default `http://localhost:3001`) with slug `STATUS_SLUG` (default `home`). It SHALL NOT use Kuma's Socket.io API or require Kuma changes.

#### Scenario: Configured instance
- **WHEN** `KUMA_URL=http://kuma.lan:3001` and `STATUS_SLUG=house`
- **THEN** the server requests `http://kuma.lan:3001/api/status-page/house` and `http://kuma.lan:3001/api/status-page/heartbeat/house`

### Requirement: Monitors come from the status page
The set of monitors SHALL be those published on the status page, each with its id, name and the name of its group on that page.

#### Scenario: Page not published
- **WHEN** the status page response has no group list (wrong slug, or the page is not published)
- **THEN** the read fails with an error saying so

### Requirement: Monitor state
Each monitor's state SHALL be taken from its latest heartbeat: 0 down, 1 up, 2 pending. Kuma's maintenance state (3) SHALL be treated as up. Any other value, or no heartbeat yet, SHALL be treated as pending.

#### Scenario: Maintenance reads as up
- **WHEN** a monitor's latest heartbeat has status 3
- **THEN** the monitor is reported as up and does not count as down or degraded

#### Scenario: No heartbeat yet
- **WHEN** a monitor has no heartbeats
- **THEN** it is reported as pending with the message "No heartbeat yet"

### Requirement: Monitor details
For each monitor the server SHALL report the latest ping (or none), its 24-hour uptime from Kuma, the latest message, and the status and ping of its last 48 heartbeats, oldest first.

#### Scenario: Recent history
- **WHEN** Kuma returns 100 heartbeats for a monitor
- **THEN** only the most recent 48 are reported, oldest first, with a ping per beat where Kuma gave one

### Requirement: Current streak start
For each monitor the server SHALL report when its current status began: the time of the earliest heartbeat in the unbroken run of its latest status. Kuma's times are UTC.

#### Scenario: Down streak
- **WHEN** a monitor's last eight heartbeats are down and the one before is up
- **THEN** its current status is reported as having begun at the first of those eight down heartbeats

### Requirement: Incident notice
If the status page has an incident posted, the server SHALL report its title, content and style.

#### Scenario: Incident posted
- **WHEN** the status page carries an incident titled "ISP outage"
- **THEN** the status includes that incident

### Requirement: Kuma load is bounded
The server SHALL serve a cached status for up to 10 seconds, SHALL share one in-flight Kuma request among concurrent callers, and SHALL re-read the status page itself only every `POLL_PAGE_MS` (default 300000 ms). Each Kuma request SHALL time out after 8 seconds.

#### Scenario: Many open tabs
- **WHEN** several dashboards ask for status within the same 10 seconds
- **THEN** Kuma receives at most one heartbeat request for them

### Requirement: Last good data on failure
When reading Kuma fails, the server SHALL keep serving the last successful monitor data, marked as not ok with the error message and the time of the last success, and SHALL re-read the status page on recovery.

#### Scenario: Kuma stops answering
- **GIVEN** the server has read Kuma successfully at 03:38
- **WHEN** the next read fails with a connection error
- **THEN** the status is marked not ok, carries the error, says the last good data is from 03:38, and still lists the monitors as they were then

#### Scenario: Never reached
- **WHEN** Kuma has never answered since start-up
- **THEN** the status is not ok, has no monitors and no last good time

### Requirement: Status endpoint
`GET /api/status` SHALL return the current status as JSON with `Cache-Control: no-store`, and SHALL answer HTTP 200 even when Kuma is unreachable, so the page can tell a Kuma outage from a dashboard outage.

#### Scenario: Kuma down
- **WHEN** Kuma is unreachable and the page requests `/api/status`
- **THEN** the response is HTTP 200 with `ok: false` and the error

