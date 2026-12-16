# Proposal

## Why

The dashboard sets no favicon, so browser tabs and phone home-screen shortcuts show a blank or generic icon. Users want their own icon (John: an original NERV-style duck for THE DUCKPOND) without baking a personal icon into the public repo.

## What Changes

- New optional top-level `favicon:` in `services.yaml`: an image file mounted next to `services.yaml` and served by the dashboard, or a URL (http(s) or `data:`), for the browser-tab icon.
- The same icon is offered as the phone home-screen icon (`apple-touch-icon`, PNG). An SVG favicon is converted to PNG on the server.
- Without `favicon:`, the dashboard uses a built-in neutral icon: an orange EVA hexagon on black.

## Capabilities

### Modified Capabilities

- `dashboard-config`: top-level `favicon`; default icon; home-screen icon.

## Impact

- `app/root.tsx` head links; new routes for the default icon and the home-screen icon; config parsing; docs (`docs/configuration.md`); mock config untouched (uses the default).
- One new runtime dependency to turn SVG into PNG (see design).

## Questions and answers

1. Ship the duck as everyone's default, or make it configurable with the duck only in John's config? **Configurable, duck only for John** (16 Dec).
2. Which duck? **C, the two-tone split duck** (16 Dec). It lives only in John's own config, not in the repo.
3. How is the icon set: file path, URL, or icon-set name? **URL only** (16 Dec).
4. Neutral default: orange EVA hexagon on black? **Yes** (16 Dec).
5. Also use it as the phone home-screen icon? **Yes** (16 Dec).
6. Later the same day John asked for a static file path too, so the duck lives as a file on his server and only the default is in the repo. **Added: file paths, relative to the services.yaml folder.**
