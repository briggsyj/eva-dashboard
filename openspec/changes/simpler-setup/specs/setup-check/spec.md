## MODIFIED Requirements

### Requirement: Check command
`npm run check` (also available as `npm run check:kuma`) SHALL run the check once, using the same `CONFIG_PATH`, `KUMA_URL` and `STATUS_SLUG` settings and defaults as the app, and SHALL be runnable both from a checkout on the LAN and inside the running container.

#### Scenario: Inside the container
- **WHEN** the owner runs `docker compose exec dashboard npm run check`
- **THEN** the check runs with the container's settings and network
