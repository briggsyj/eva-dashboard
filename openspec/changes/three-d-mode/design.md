# Design

## Context

The prototype (artifact "EVA dashboard: Default and 3D modes") is plain JS against a mocked state object. The app has one route (`/`) whose loader returns config, status and system data, and polls `/api/status` and `/api/system`.

## Decisions

- **Same data, one model.** The `/` loader moves to `app/server/page-data.server.ts` and both routes use it; polling and live-reload hooks move to `app/components/live.tsx`. A pure function `buildSceneModel(page, status, system, stale)` in `app/lib/scene-model.ts` turns them into the scene model (groups, services with state, ping history, uptime and since; hosts with state, kind, via and Glances readings; internet latency). It uses the same matching rules as the Default page, including UNLISTED monitors and host state falling back to Glances.
- **Scenes are imperative modules** under `app/three-d/`, ported from the prototype to TypeScript, each exporting `start(host, model, opts) -> { update(model), dispose() }`. A React component mounts the scene in an effect, calls `update` on each poll, rebuilds when the structure (groups, service and host names) changes or the viewport changes size class, and disposes on leave (animation loop, listeners, GPU resources, DOM).
- **Surfaces.** HTML-in-Canvas when `texElementSubImage2D`, `requestPaint` and `updateElementGeometry` exist (canvas `content="drawable"`, panels `[drawable]`, upload on `paint`, `updateElementGeometry` keeps hit-testing aligned). Otherwise CSS3DRenderer places the same elements. Without WebGL 2 or 1: no scene.
- **Lazy three.js.** The scene modules are loaded with `import()`, so three.js and the scene code are a separate chunk fetched only on `/3d`.
- **URLs and memory.** `/3d` and `/3d/:scene` (`prism`, `geofront`; anything else redirects to `/3d`). Switching sets cookie `eva-view` (`default`, `prism` or `geofront`, one year, path `/`). The `/` loader redirects to the scene when the cookie names one, or when there is no cookie and `view:` names one. Server-side, so there is no flash.
- **Switch hidden without WebGL**: decided after hydration, so the server render is unchanged.
- **Tiles in 3D** are real links (`href` = service URL) or copy buttons using the same copy helper as the Default page.
- **Header in 3D** reuses the Default header markup (title, SYNC countdown, clock, status plate) plus the Prism | Geofront sub-switch.
- **Reduced motion** shortens transitions and stops idle rotation, as in the prototype.

## Risks

- HTML-in-Canvas is new and may change; the CSS 3D path is the safety net and is chosen at run time.
- GPU cost on low-end devices: pixel ratio capped at 2, terrain resolution lower on phones, the loop stops when the tab is hidden (requestAnimationFrame).

## Open Questions

None.
