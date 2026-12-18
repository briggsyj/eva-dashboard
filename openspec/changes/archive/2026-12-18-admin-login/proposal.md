# Proposal

## Why

Some tiles (infrastructure tools, admin panels) are noise for the household. John wants to flag them as internal and see them only after logging in as an admin.

## What Changes

- Services can be flagged `internal: true`; a top-level `internal_groups: [Infra]` flags whole groups.
- One admin account from the environment: `ADMIN_USER` (default `admin`) and `ADMIN_PASSWORD`. Without `ADMIN_PASSWORD` there is no login and everything is shown.
- A padlock button in the top bar opens a small log-in panel; logged in it reads `ADMIN | LOG OUT`. A signed, HTTP-only cookie keeps the admin signed in for 30 days.
- The server leaves internal tiles, their groups and their status out of the page, `/api/status` and the 3D scenes for everyone else.
- The setup check warns when internal entries exist but `ADMIN_PASSWORD` is not set.

## Capabilities

### Modified Capabilities

- `dashboard-config`: `internal` and `internal_groups`.
- `status-dashboard`: admin login, hiding of internal entries.
- `setup-check`: warns about internal entries without a password.

## Out of scope

Hiding machines on the map (`hosts:`), multiple users, roles, and real hardening: this tidies the page, it does not protect secrets. Over plain HTTP the password is not encrypted.

## Questions and answers

1. Flag per service, per group, or both? **Both** (John, 18 Dec).
2. Hide machines on the map too? **No**, tiles only (John, 18 Dec).
3. Leave internal entries out on the server, not just hide them? **Yes** (John, 18 Dec).
4. Padlock button, drop-down log-in panel, 30-day cookie, log-out button, credentials from `.env`? **Yes**; mockup approved (John, 18 Dec).
5. No password set: show everything, warn in the setup check? **Default taken** (not answered); John approved the build.
