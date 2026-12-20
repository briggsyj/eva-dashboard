# setup-check Specification

## Purpose

A one-shot command that checks the real Uptime Kuma status page, `services.yaml` and each machine's Glances against what the dashboard expects, so setup mistakes show up as a clear report instead of a quietly wrong dashboard.

## Requirements

### Requirement: Check command
`npm run check:kuma` SHALL run the check once, using the same `CONFIG_PATH`, `KUMA_URL` and `STATUS_SLUG` settings and defaults as the app, and SHALL be runnable both from a checkout on the LAN and inside the running container.

#### Scenario: Inside the container
- **WHEN** the owner runs `docker compose exec dashboard npm run check:kuma`
- **THEN** the check runs with the container's settings and network

### Requirement: Read only
The check SHALL only read: the config file, Kuma's public status-page endpoints and Glances' REST API. It SHALL NOT change Kuma, Glances or the config.

#### Scenario: Endpoints used
- **WHEN** the check runs
- **THEN** its only requests are GETs to `/api/status-page/<slug>`, `/api/status-page/heartbeat/<slug>` and Glances `/api/4/...` endpoints

### Requirement: Config check
The check SHALL load the config with the app's own rules and report every problem the app would report.

#### Scenario: Broken config
- **WHEN** `services.yaml` has a service with no group
- **THEN** the check reports the same message the app would and fails

### Requirement: Status page check
The check SHALL read the status page and heartbeats with the app's own parsing, and report the page's monitors with their current state, or why the page could not be read.

#### Scenario: Wrong slug
- **WHEN** `STATUS_SLUG` names a page that does not exist or is not published
- **THEN** the check reports the URL tried and that the page has no monitor list, and fails

#### Scenario: Kuma unreachable
- **WHEN** `KUMA_URL` cannot be reached
- **THEN** the check reports the URL and the network error, and fails

#### Scenario: Page read
- **WHEN** the page and heartbeats are read
- **THEN** the check lists each monitor's name, group, state and last ping

### Requirement: Monitor name check
The check SHALL compare the monitor names that `services.yaml` refers to (services, machines and the internet monitor) with the monitors on the page, using the app's matching rules.

#### Scenario: Name not on page
- **WHEN** a service's monitor name matches no monitor on the page
- **THEN** the check names the service and the missing monitor, suggests the closest page monitor name if any, and fails

#### Scenario: Monitor not in config
- **WHEN** a page monitor is not referred to by any service, machine or internet setting
- **THEN** the check lists it as one the dashboard will show under UNLISTED, without failing

### Requirement: Glances check
For each machine with a Glances address, the check SHALL read the endpoints the app uses and report whether each field the app needs is present: CPU and memory percent, the configured disk's mount point and percent, and network interfaces with receive and send rates.

#### Scenario: All fields present
- **WHEN** a machine's Glances answers with every field
- **THEN** the check shows the readings the dashboard would show for it

#### Scenario: Disk not found
- **WHEN** the configured `disk` is not among the machine's mount points
- **THEN** the check names the machine and disk, lists the mount points Glances did report, and fails

#### Scenario: Glances unreachable
- **WHEN** a machine's Glances address cannot be reached
- **THEN** the check names the machine, the address and the error, and fails

#### Scenario: Unexpected field names
- **WHEN** a Glances answer lacks a field the app reads
- **THEN** the check names the endpoint and the missing field, and fails

### Requirement: Result
The check SHALL finish with a summary of problems found and exit with status 0 when there are none, and non-zero otherwise. It SHALL check everything it can before exiting, rather than stopping at the first problem.

#### Scenario: Clean setup
- **WHEN** config, Kuma and every Glances check pass
- **THEN** the check prints that the setup is OK and exits 0

#### Scenario: Several problems
- **WHEN** Kuma is unreachable and one machine's disk is missing
- **THEN** both problems are reported and the check exits non-zero

### Requirement: Internal services need a password
The setup check SHALL warn when services are internal but `ADMIN_PASSWORD` is not set, because then everyone sees them.

#### Scenario: No password
- **WHEN** a service is internal and `ADMIN_PASSWORD` is empty
- **THEN** the check prints a WARN saying internal services are visible to everyone
