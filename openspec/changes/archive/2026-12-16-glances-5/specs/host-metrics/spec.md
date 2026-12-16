## MODIFIED Requirements

### Requirement: Glances source
For each machine with a `glances` URL, the server SHALL read `quicklook`, `fs` and `network` from Glances REST API version 5 (`/api/5/…`) or version 4 (`/api/4/…`). Network rates SHALL be read from `bytes_recv`/`bytes_sent` in version 5 and from `bytes_recv_rate_per_sec`/`bytes_sent_rate_per_sec` in version 4. Machines without a URL SHALL have no readings and SHALL NOT cause errors.

#### Scenario: Machine without Glances
- **WHEN** a machine has no `glances` URL
- **THEN** its reading has no metrics and no error

## ADDED Requirements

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
