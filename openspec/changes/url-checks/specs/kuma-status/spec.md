## MODIFIED Requirements

### Requirement: Kuma source
The server SHALL read only Kuma's public status-page endpoints, `/api/status-page/<slug>` and `/api/status-page/heartbeat/<slug>`, at the base URL `KUMA_URL` with slug `STATUS_SLUG` (default `home`). It SHALL NOT use Kuma's Socket.io API or require Kuma changes. When `KUMA_URL` is unset or empty, the server SHALL make no Kuma requests and report the status as ok with only URL checks.

#### Scenario: Configured instance
- **WHEN** `KUMA_URL=http://kuma.lan:3001` and `STATUS_SLUG=house`
- **THEN** the server requests `http://kuma.lan:3001/api/status-page/house` and `http://kuma.lan:3001/api/status-page/heartbeat/house`

#### Scenario: No Kuma
- **WHEN** `KUMA_URL` is not set
- **THEN** `/api/status` is ok and lists only the URL checks
