# Proposal

## Why

A monitor can stay on standby for days or weeks (paused in Kuma, or in long maintenance). It still gets a full-size 7-segment STANDBY FOR timer, which takes space and draws the eye like an incident. It also stops at 10H+, so it says little.

## What Changes

- Outage timers are only for down and pending monitors. Standby monitors get no timer.
- Standby still shows everywhere else as before: the service tile (STANDBY or STANDBY · DOWN), its hill, the hex-field tags, the STANDBY banner and the verdict count.

## Capabilities

### Modified Capabilities

- `status-dashboard`: outage timers.

## Impact

- `app/routes/home.tsx` (timers list), `app/components/Outage.tsx` (standby branch removed).
- Depends on `kuma-states`: archive it first, then this change.

## Questions and answers

1. What replaces the standby timer? **Nothing extra; tiles, hills and the count are enough** (John, 16 Dec).
2. Keep standby in the hex-field tags? **Keep as now** (John, 16 Dec).
