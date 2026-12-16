# Proposal

## Why

John uses Kuma's states to tell unexpected outages (down) from expected ones (paused, maintenance). The dashboard folds them together: pending shows as DEGRADED/WARNING with a SLOW tag, maintenance counts as up, and a paused monitor keeps whatever its last state was. The banners should follow Kuma's own states.

## What Changes

- New monitor state **standby**: Kuma maintenance (status 3), or no heartbeat for 10 minutes. Kuma's public status page has no paused flag, so silence is how a paused monitor shows.
- A monitor that went quiet after a failed check, or has no heartbeats at all, is standby, not down: planned downtime raises no ALERT and is not counted as down, but its tag and tile read STANDBY·DOWN.
- Overall state precedence: down > pending > standby > nominal.
- Banners: ALERT (down), PENDING (pending), STANDBY (standby, calm: the field graphic does not spread), ALL NOMINAL. ALERT, ALL NOMINAL and STATUS UNKNOWN / LINK LOST are unchanged.
- Tags read LOST, PENDING or STANDBY; outage timers read DOWN FOR, PENDING FOR or STANDBY FOR; tiles and beat strips show standby in grey.
- Down, pending and standby monitors are all listed; only down and pending count towards the field's spread.

## Capabilities

### Modified Capabilities

- `kuma-status`: maintenance and silence read as standby.
- `status-dashboard`: overall state, header, verdict, tags, outage timers and tile status.

## Questions and answers

1. Label for expected outages? **STANDBY** (John, 16 Dec).
2. Align banners with Kuma, keeping Up, Alert and Status unknown? **Yes** (John, 16 Dec).
4. Paused after going down (Chaptarr), or paused with no heartbeats (Minecraft)? **Known down but planned: STANDBY, no ALERT** (John, 16 Dec).
3. Order and paused detection? **ALERT > PENDING > STANDBY (maintenance or 10+ minutes silent) > NOMINAL** (John, 16 Dec).
