# Proposal

## Why

Glances started with `--password` answers every API call with HTTP 401, so the dashboard shows no metrics for that machine. The owner runs Glances 5 with a password.

## What Changes

- New optional host settings: `glances_password_env` names an environment variable (set in `.env`) holding the Glances password, and `glances_user` (default `glances`) the user name. The password never goes in `services.yaml`.
- The server sends HTTP Basic credentials to that machine's Glances (Glances 4 and 5 both accept Basic). The credentials stay on the server.
- A named variable that is not set is a config error naming the variable, so a missing secret is found at start, not as missing metrics.
- A 401 is reported with a hint: "wants a login" without credentials, "refused the user name or password" with them. It does not trigger the v5 → v4 fallback.
- `check:kuma` logs in the same way and reports "logged in"; the mock's `storage` host wants a login; docs, `.env.example` and `openspec/config.yaml` explain it.

## Capabilities

### Modified Capabilities

- `dashboard-config`: Glances login settings.
- `host-metrics`: Glances login.

## Questions and answers

1. Login method? **HTTP Basic, password from an environment variable** (scope set with the owner via the project coordinator: "Treat the proposal as approved as long as it stays within basic auth plus env-var credentials").
2. Glances 5's JWT tokens (`/api/5/token`)? **Not used**: Basic is accepted on every call and Glances caches a proven login, so tokens add state for no gain.
