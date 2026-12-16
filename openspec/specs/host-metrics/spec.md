# host-metrics Specification

## Purpose

Supplies live CPU, memory, disk and network readings for each physical machine from its Glances API, plus a short CPU history, so the dashboard can show how the machines are coping.

## Requirements

### Requirement: Glances source
For each machine with a `glances` URL, the server SHALL read `quicklook`, `fs` and `network` from Glances REST API version 5 (`/api/5/…`) or version 4 (`/api/4/…`). Network rates SHALL be read from `bytes_recv`/`bytes_sent` in version 5 and from `bytes_recv_rate_per_sec`/`bytes_sent_rate_per_sec` in version 4. Machines without a URL SHALL have no readings and SHALL NOT cause errors.

#### Scenario: Machine without Glances
- **WHEN** a machine has no `glances` URL
- **THEN** its reading has no metrics and no error

### Requirement: Glances API version detection
The server SHALL try API version 5 first and fall back to version 4 only when version 5 answers HTTP 404. It SHALL remember per address the version that answered, ask it first next time, and detect again when that version answers 404.

#### Scenario: Glances 5
- **WHEN** a machine's Glances answers `/api/5/quicklook`
- **THEN** its readings come from `/api/5/…`, with network rates from `bytes_recv` and `bytes_sent`

#### Scenario: Glances 4
- **WHEN** a machine's Glances answers 404 on `/api/5/quicklook` and serves `/api/4/…`
- **THEN** its readings come from `/api/4/…`, and later readings ask `/api/4/…` first

#### Scenario: Neither version
- **WHEN** a machine's Glances answers 404 on both versions
- **THEN** the machine has no metrics and an error naming both versions

#### Scenario: Glances down
- **WHEN** a machine's Glances refuses connections
- **THEN** the machine has no metrics and the error, and no other version is tried

### Requirement: Readings
For each machine the server SHALL report CPU percent and memory percent, the used percent of the configured disk mount point, and receive and send rates in megabits per second. Any value Glances does not supply SHALL be reported as missing, not as an error.

#### Scenario: Disk mount not found
- **WHEN** the machine's `disk` is `/mnt/data` but Glances lists no such mount point
- **THEN** disk usage is reported as missing while CPU, memory and network are still reported

### Requirement: Network interface choice
The server SHALL report the network interface named by the machine's `interface` setting; when none is set, the busiest interface by combined receive and send rate, ignoring loopback.

#### Scenario: Busiest interface
- **WHEN** no interface is configured and `eth0` carries more traffic than `docker0`
- **THEN** the network readings are those of `eth0`

### Requirement: Network load percent
The server SHALL report network load as the larger of the receive and send rates as a percentage of the machine's `link_mbit`, capped at 100.

#### Scenario: Gigabit link
- **WHEN** `link_mbit` is 1000 and the machine receives at 250 Mbit/s and sends at 40 Mbit/s
- **THEN** network load is 25%

### Requirement: Glances load is bounded
Readings SHALL be cached per machine for the shorter of 5 seconds and half the sample interval, so many open dashboards cost one set of Glances requests.

#### Scenario: Several tabs
- **WHEN** three dashboards ask for system data within 2 seconds
- **THEN** each machine's Glances is read once

### Requirement: CPU history
From server start, the server SHALL record each machine's CPU percent every `SYSTEM_SAMPLE_MS` (default 10000 ms), keeping the latest 60 samples. A failed reading SHALL be recorded as a gap. Sampling SHALL not run when no machine has Glances.

#### Scenario: History after ten minutes
- **WHEN** the server has run for ten minutes with the default interval
- **THEN** the history holds the latest 60 samples, about the last ten minutes

#### Scenario: No Glances anywhere
- **WHEN** no machine has a `glances` URL
- **THEN** no sampling happens and the history stays empty

### Requirement: System endpoint
`GET /api/system` SHALL return JSON with each machine's reading, the CPU history and the sample interval, with `Cache-Control: no-store`.

#### Scenario: Request
- **WHEN** the page requests `/api/system`
- **THEN** it receives HTTP 200 with the readings, the history rows and the sample interval in milliseconds

### Requirement: Per-machine Glances failure
When a machine's Glances cannot be read, that machine SHALL be reported with no metrics and the error, and the other machines SHALL be unaffected. Each request SHALL time out after 4 seconds.

#### Scenario: One machine's Glances down
- **WHEN** the Glances of `storage` refuses connections and that of `server-1` answers
- **THEN** `server-1` has readings and `storage` has no metrics and an error

### Requirement: Glances login
When a host has Glances login settings, every Glances request SHALL carry HTTP Basic credentials. An HTTP 401 SHALL be that machine's error, SHALL NOT trigger the version fallback, and SHALL say whether a login is missing or was refused.

#### Scenario: Login needed but not configured
- **WHEN** a machine's Glances answers 401 and the host has no login settings
- **THEN** the machine has no metrics and an error saying Glances wants a login

#### Scenario: Wrong password
- **WHEN** a machine's Glances answers 401 to the configured login
- **THEN** the machine has no metrics and an error saying Glances refused the user name or password
