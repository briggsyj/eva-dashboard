## ADDED Requirements

### Requirement: URL check report
The check SHALL run each URL check from `services.yaml` once with the app's own probe and report its result, failing on a URL that does not count as up. URL-checked entries SHALL be left out of the monitor name check. When `KUMA_URL` is not set, the check SHALL skip the status page and monitor name checks and say so.

#### Scenario: Router answers
- **WHEN** the router's check URL answers HTTP 200 in 12 ms
- **THEN** the check reports it as up with HTTP 200 and 12 ms

#### Scenario: Without Kuma
- **WHEN** `KUMA_URL` is not set
- **THEN** the check says Kuma is not configured and does not fail for it
