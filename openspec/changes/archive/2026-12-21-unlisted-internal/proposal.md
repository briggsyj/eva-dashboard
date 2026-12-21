# Proposal

## Why

Kuma monitors that no tile, machine or internet panel uses fall back to the UNLISTED group. John wants that fallback group seen only by the logged-in admin, like his other internal groups.

## What Changes

- `internal_groups:` accepts `Unlisted` (case-insensitive). The UNLISTED fallback group then counts as internal, and it does not trigger the "no service is in group" warning.
- For visitors, the server leaves those unlisted monitors out of the page, `/api/status` and the 3D scenes. The admin still sees them, with the INTERNAL tag on the group.

## Capabilities

### Modified Capabilities

- `dashboard-config`: `internal_groups` can name UNLISTED.
- `status-dashboard`: unlisted monitors hidden from visitors when UNLISTED is internal.

## Out of scope

Making UNLISTED internal by default: without the flag nothing changes.

## Questions and answers

1. Opt-in flag or always hidden? **Via `internal_groups: [Unlisted]`**, matching the existing option (John asked for the group to be login-only, 21 Dec).
