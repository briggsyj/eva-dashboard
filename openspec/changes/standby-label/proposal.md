# Proposal

## Why

A Kuma monitor that is paused, or has not reported yet, reads as pending, and the dashboard labels it SLOW. John pauses monitors for expected outages and keeps "down" for unexpected ones, so SLOW is the wrong word: these are on standby, not slow.

## What Changes

- The verdict tag for a pending (degraded) monitor reads STANDBY instead of SLOW.
- The outage timer for a degraded service reads "STANDBY · PAUSED OR RETRYING" instead of "SLOW OR RETRYING".
- Down monitors (LOST, NOT RESPONDING), the CAUTION plate and the internet panel's SLOW (latency over `warn_ms`) are unchanged.

## Capabilities

### Modified Capabilities

- `status-dashboard`: the pending tag and outage wording.

## Questions and answers

1. Which label for expected outages? **STANDBY** (John, 16 Dec, option 1).
