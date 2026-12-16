# Design

`home.tsx` already splits monitors into `troubled` (down, then pending) and `standby`. The timers section renders `troubled` instead of `affected`, and shows only when `troubled` is non-empty. `affected` still feeds the hex-field tags, so they are unchanged.

`Outage` loses its standby branches (labels, message, `data-standby`), since it is no longer given a standby monitor.
