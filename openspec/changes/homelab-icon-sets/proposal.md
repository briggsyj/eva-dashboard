# Proposal

## Why

Service icons come only from Simple Icons, which holds brand logos and leaves out most self-hosted apps. In the owner's real `services.yaml`, 12 services (Seerr, Prowlarr, Lidarr, Bazarr, Chaptarr, Tracearr, Glances, Arcane, Bento PDF, CyberChef, AMP, Modlist) had no icon and were given the nearest brand instead. Dashy solves this by offering several icon sets behind a prefix; this change offers the homelab-oriented ones the same way.

## What Changes

- `icon:` takes a prefix that picks the set, as in Dashy:
  - no prefix or `si-`: Simple Icons (as today, bundled).
  - `mdi-`: Material Design Icons, bundled from `@mdi/js`, for generic symbols (e.g. `mdi-puzzle`).
  - `hl-`: homarr-labs Dashboard Icons (Dashy's "Home-Lab icons").
  - `sh-`: selfh.st icons.
- `hl-` and `sh-` icons are fetched by the server from jsDelivr the first time they are needed, cached in memory and on disk, and served to the browser from `/icons/<set>/<name>`, so phones and laptops on the LAN never fetch from the internet. SVG is preferred, PNG is the fallback.
- Every icon is drawn in one colour, the theme's accent, as now: fetched icons are used as a mask, so they turn red with the rest of the tile when a service is down.
- Unknown names warn in the log and show the placeholder, never fail loading.
- README, sample config and third-party notices name the new sets and their licences.

## Capabilities

### Modified Capabilities

- `dashboard-config`: Service icons: prefixes for four icon sets, server-side fetch and cache for the two remote sets, one-colour rendering.

## Questions and answers

The owner asked to implement directly ("implement the further icon sets; PR commit and release"), so the usual round of questions was skipped. The choices made in their place are listed under Open Questions in `design.md`.

## Out of scope

- Dashy's favicon APIs, Font Awesome, emoji, generative icons and icons by URL: they either call third-party services from the browser or do not fit the one-colour EVA look.
- Bundling the Dashboard Icons or selfh.st sets in the image (thousands of files, most unused).
