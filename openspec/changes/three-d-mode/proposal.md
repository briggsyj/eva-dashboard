# Proposal

## Why

The dashboard is a flat page. A 3D mode gives the same live data a more informative and more playful view (a turning prism of sections, and a landscape of the network), without changing the page people already use. It was prototyped as an artifact (17 Dec) and approved: "build the 3d version".

## What Changes

- The dashboard gets two modes: **Default** (the page exactly as it is now) and **3D**. A small DEFAULT | 3D switch in the header moves between them.
- 3D has two scenes, built only from services.yaml and the live status and Glances data, with no host names or counts assumed:
  - **Prism**: the sections on the faces of a turning prism (STATUS, one face per group, SYSTEM). Each face is layered in depth; tiles open the service or copy its text like the Default tiles.
  - **Geofront**: a landscape. Hosts are placed by their `via` tree and drawn by `kind`; each group is a district of buildings whose height is the service's median response time; down entries get a red beam. Tap anything for a detail card.
- 3D has its own URLs: `/3d` (Prism), `/3d/prism`, `/3d/geofront`.
- The browser remembers the last mode used (a cookie), so `/` opens the remembered mode.
- New optional top-level `view:` in services.yaml (`default`, `prism` or `geofront`; `3d` = `prism`) sets the starting view for browsers that have not chosen one. Default: `default`.
- Panels in 3D are live HTML drawn into the WebGL scene with HTML-in-Canvas where the browser supports it, otherwise placed with CSS 3D transforms. Without WebGL the 3D switch is hidden and `/3d` shows a notice with a link back.
- three.js (already a dependency) is bundled and loaded only when 3D opens. Nothing comes from a CDN.

## Capabilities

### New Capabilities

- `three-d-mode`: the 3D mode, its scenes, URLs and fallbacks.

### Modified Capabilities

- `status-dashboard`: the header carries the mode switch; `/` honours the remembered or configured view.
- `dashboard-config`: optional `view:`.

## Impact

- New routes `app/routes/three-d.tsx` (`/3d`, `/3d/:scene`); new `app/three-d/` (surfaces, environment, UI pieces, Prism, Geofront) and `app/lib/scene-model.ts` (live data to scene model, tested).
- `home.tsx`: loader and polling hooks moved to shared modules so both modes use the same data; header gets the switch. No other visible change.
- `config.server.ts` (`view`), docs (configuration, README mention), mock/sample config untouched except an optional commented `view:` line.

## Questions and answers

1. Should the mode have its own URL, and should the browser remember it? Default stays the landing page? **Yes to both** (John, 18 Dec).
2. 3D on for everyone, with an optional services.yaml setting to start in 3D? **Yes**.
3. Browsers that cannot draw HTML-in-Canvas use the simpler CSS 3D version; hide the switch only without WebGL? **Yes**.
4. Bundle three.js and load it only when 3D opens, no CDN? **Yes**.
5. Prism faces as in the mockup (STATUS, groups, SYSTEM), no map or terrain face, and no "Simulate an outage" button? **Yes** (read as accepting the suggested default).
