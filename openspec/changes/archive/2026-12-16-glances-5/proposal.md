# Proposal

## Why

Glances 5 serves its REST API at `/api/5/…` and answers `/api/4/…` with 404, so a machine running Glances 5 shows no metrics (`[glances] <host>: quicklook answered HTTP 404`). Glances 4 installs must keep working.

## What Changes

- The server asks each machine's Glances for API v5 first and falls back to v4 on a 404, then remembers the version that answered per address. If that version later answers 404 (Glances upgraded or downgraded), it detects again.
- Network rates are read per version: v5's `bytes_recv`/`bytes_sent` are per second; v4 keeps `bytes_*_rate_per_sec` (its `bytes_*` count since the last refresh, so they are not used).
- `npm run check:kuma` detects the version the same way, reports it, and checks that version's fields.
- The mock serves v5 for the host with `disk:` set and v4 for the others, so both paths run.
- README and `openspec/config.yaml` say v4 or v5.

## Capabilities

### Modified Capabilities

- `host-metrics`: Glances source requirement covers v5 and v4 with detection.

## Questions and answers

1. Auto-detect per host, or a `glances_api` setting? **Auto-detect** (John: "yes" to the defaults).
2. Support v3 too? **No**: v4 and v5 only; v3 was never supported.
3. Glances `--password` login? **Out of scope**: Glances runs without a password on the LAN.
