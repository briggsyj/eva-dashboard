# Proposal

## Why

A monitor paused in Kuma after a failed check shows "STANDBY · DOWN" on its tile and "STANDBY·DOWN" in the verdict tags, while one paused without a failed check shows "STANDBY". Two labels for the same thing (paused) is confusing.

## What Changes

- One label per state: DOWN when Kuma reports the monitor down, STANDBY when it is paused (silent) or in maintenance. The combined STANDBY · DOWN label is gone from tiles and verdict tags.
- The status API no longer reports a quiet monitor's last heartbeat state (`lastBeat`), since nothing uses it.

## Capabilities

### Modified Capabilities

- `kuma-status`: monitor state and standby.
- `status-dashboard`: verdict tags.

## Impact

- `app/routes/home.tsx`, `app/server/kuma-normalize.ts`, `app/lib/types.ts`, tests.
- Follows `kuma-states`, `standby-no-timer` and `responsive-layout`: archive those first.

## Questions and answers

1. Paused after going down (Chaptarr)? **STANDBY only; DOWN only when Kuma reports it down** (John, 18 Dec).
