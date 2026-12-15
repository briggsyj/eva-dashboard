# Proposal

## Why

The dashboard was built before OpenSpec was set up, so `openspec/specs/` is empty and later changes have nothing to be compared against. This change records how the app behaves today as the baseline, without changing any code.

## What Changes

- Add specs describing the current behaviour of the app, as observed in the code at commit `de17621`.
- No code, configuration or behaviour changes. Where the code behaves in a way that may not be intended, the specs record what it does now and `design.md` lists it as an open question rather than fixing it.

## Capabilities

### New Capabilities

- `dashboard-config`: reading and validating `services.yaml` (title, services, machines, internet monitor), icon lookup, and the rule that the file is read once per process.
- `kuma-status`: fetching Uptime Kuma's public status-page endpoints, turning them into monitor states, caching, and serving the last good data when Kuma fails; exposed at `/api/status`.
- `host-metrics`: reading CPU, RAM, disk and network from each machine's Glances API, the CPU history sampler, and `/api/system`.
- `status-dashboard`: the page itself: overall verdict, alert band, connector wall, outage timers, quicklinks, the SYSTEM section, polling and the stale state.

### Modified Capabilities

None. No specs exist yet.

## Impact

- Adds files under `openspec/changes/baseline-dashboard-spec/` only; once archived, under `openspec/specs/`.
- No effect on code, dependencies, APIs or deployment.
