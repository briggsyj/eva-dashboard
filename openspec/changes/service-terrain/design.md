# Design

## Data

No new API calls. `/api/status` already carries, per monitor, `status` and `pings` (the last 48 heartbeats' response times). `app/lib/terrain.ts` turns the service list and monitors into hills:

- one hill per service whose monitor is on the status page (as the quicklinks match them);
- height = median of the last 10 non-null pings; 0 when the service is down or has none;
- flag: `down` (status 0), `pending` (2), `standby` (3), `slow` (median > 300 ms), else `up`.

## Layout

Groups are laid out on a near-square grid of regions inside the central part of the plane (the component's camera is a fixed close-up that crops the outer edge), and each group's services on a small grid inside its region. Each hill is a Gaussian bump; the surface is the sum, sampled by the component. The elevation range is `[0, max(500, tallest × 1.15)]` so a calm fleet does not look alarming.

## Component

`topo-map.tsx` is copied from Evangelion UI (MIT) with the fullscreen dialog removed, so `@ui-sdk/react` is not needed. It needs `three` and `post-sync.ts` (from the EVA-UI base). The section imports it with `React.lazy` after hydration, so three.js stays out of the server bundle and the first paint. It checks for WebGL first and shows a note when there is none.

Markers: up = small mint ring; slow = yellow pin; pending = amber pin; standby = blue diamond; down = red octahedron plus a red spike.

## Open Questions

None.
