# Proposal

## Why

On a phone the outage timers are wider than the screen, so the whole page scrolls sideways; the system map is cut off, and the disk and metrics panels squeeze into a narrow column. On a tablet the state tags (DOWN, STANDBY · DOWN) push service names into ellipses.

## What Changes

- No sideways page scroll at any width from 360 px up.
- Outage timers fill the width; below 560 px the digits sit above the details.
- Quicklink state tags sit on the tile's top edge below 1100 px, so names stay whole.
- Below 560 px: tighter page padding, disk and metrics stack full width with metrics in three columns, the system map shrinks to fit, long hex-field tag names are cut with an ellipsis.

## Capabilities

### Modified Capabilities

- `status-dashboard`: a responsive layout requirement.

## Impact

- `app/app.css`, `app/components/SystemSection.tsx` (map `minScale`). No data or config changes.
