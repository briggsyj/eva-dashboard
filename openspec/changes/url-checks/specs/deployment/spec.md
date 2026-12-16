## MODIFIED Requirements

### Requirement: Environment settings
The compose service SHALL pull `latest` by default, or the tag named by `EVA_TAG`, and SHALL pass the settings in a `.env` file (with an `.env.example` in the repository): `KUMA_URL` and `STATUS_SLUG` when Kuma is used, and the other settings the app reads (`POLL_*`, `CHECK_INTERVAL_MS`, `SYSTEM_SAMPLE_MS`, `TZ`). Kuma and Glances are reached by LAN address; the compose file SHALL NOT run Kuma or Glances.

#### Scenario: Kuma by LAN address
- **WHEN** `.env` sets `KUMA_URL=http://192.168.1.20:3001` and `STATUS_SLUG=home`
- **THEN** the dashboard reads the `home` status page at that address

#### Scenario: Missing Kuma setting
- **WHEN** `.env` does not set `KUMA_URL`
- **THEN** the dashboard starts and shows status from URL checks only
