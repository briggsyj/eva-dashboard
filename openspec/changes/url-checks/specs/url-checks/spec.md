## ADDED Requirements

### Requirement: URL probe
For each entry with a URL check, the server SHALL send a GET request to its URL, without following redirects and without verifying TLS certificates, and SHALL count any HTTP answer with a status below 500 as up and a status of 500 or more, a timeout after 8 seconds or a connection error as a failure. The response time SHALL be the time until the response headers arrive.

#### Scenario: Login page
- **WHEN** a checked URL answers HTTP 401
- **THEN** the result is up, with the response time and the message `HTTP 401`

#### Scenario: Self-signed router
- **WHEN** the check is `https://192.168.1.1:8443` and the router has a self-signed certificate
- **THEN** the certificate is accepted and the result depends only on the HTTP status

#### Scenario: Server error
- **WHEN** a checked URL answers HTTP 503
- **THEN** the result is a failure with the message `HTTP 503`

#### Scenario: Unreachable
- **WHEN** the connection is refused or nothing answers within 8 seconds
- **THEN** the result is a failure with the error as its message and no response time

### Requirement: URL check states
A checked entry's state SHALL be up when its latest result is up, pending after one failure following an up result (or as the first result), and down after two or more failures in a row. Before the first result it SHALL be pending with the message "Not checked yet". The same rule SHALL give the state of each beat in its history.

#### Scenario: One failure
- **WHEN** the results are up, up, failure
- **THEN** the state is pending

#### Scenario: Two failures
- **WHEN** the results are up, failure, failure
- **THEN** the state is down, and its streak began at the time of the second failure

### Requirement: URL check schedule and history
The server SHALL run every URL check when it starts and then every `CHECK_INTERVAL_MS` (default 60000 ms), and SHALL keep the last 100 results per entry in memory. It SHALL report for each entry the latest response time, the share of kept results that were up as its uptime, the last 48 results as its beats and pings, the latest message and when the current state began. History SHALL start empty after a restart.

#### Scenario: Restart
- **WHEN** the container restarts
- **THEN** each checked entry's history holds only results since the start

#### Scenario: First page load
- **WHEN** the page is loaded right after the server starts
- **THEN** the server waits for the first round of checks (at most the 8 second timeout) before answering

### Requirement: URL checks in the status
Each URL check SHALL appear in `/api/status` as a monitor named after its entry (the service or host name, or the internet label), with a look-up key that cannot equal a Kuma monitor name, and the page SHALL treat it like a Kuma monitor everywhere: tile lamp, banners, outage cards, map, internet panel and terrain. URL checks SHALL never be listed under UNLISTED.

#### Scenario: Static site down
- **WHEN** the service Collage Creator has `check: url` and its URL stops answering for two checks
- **THEN** the tile lamp shows down and the page's overall state is ALERT
