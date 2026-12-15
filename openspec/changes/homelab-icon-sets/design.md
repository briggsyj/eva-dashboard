# Design

## Context

`parseConfig` resolves `icon` to a Simple Icons SVG path on the server; the page draws it with `<Icon path>` in `currentColor` (the accent, red when down). `scripts/check-kuma.mjs` imports `config.server.ts` from source inside the image, so that file must stay free of network side effects and new local imports. The dashboard is reached over the LAN and Tailscale; the NUC itself has internet access.

## Decisions

### Prefixes as in Dashy
`si-`/none, `mdi-`, `hl-`, `sh-`. Same names as Dashy so icon names can be copied from Dashy configs and from the sets' own sites. Existing configs keep working unchanged.

### Which sets
| Set | Licence | Coverage of the 12 | Delivery |
|---|---|---|---|
| Dashboard Icons (`hl-`) | Apache-2.0 | 11 (all but Modlist) | fetched, cached |
| selfh.st (`sh-`) | CC BY 4.0 | 11 (all but Modlist; AMP as `cubecoders-amp`) | fetched, cached |
| MDI (`mdi-`) | Apache-2.0 | generic symbols (Modlist) | bundled (`@mdi/js`) |
Apache-2.0 is compatible with GPL-3.0; the CC BY 4.0 icons are not shipped in the image, only fetched at run time, and are credited in THIRD_PARTY_NOTICES.

### Fetch on the server, cache, serve same-origin
`app/server/icons.server.ts` fetches `https://cdn.jsdelivr.net/gh/homarr-labs/dashboard-icons/{svg,png}/<name>` or `.../gh/selfhst/icons/{svg,png}/<name>` with a 5 s timeout, accepts only `image/svg+xml` or `image/png` under 512 KB, and keeps the bytes in memory and in `ICON_CACHE_DIR` (default: a folder in the OS temp dir; mount a volume to keep it across container re-creation). The route `/icons/:set/:name` serves only icons named in `services.yaml`, so it is not an open proxy. Failures are retried after 10 minutes and answered with the placeholder. The home loader warms the cache once per process so unknown names are logged at start.
- Alternative: let the browser load jsDelivr directly (Dashy's way). Rejected: LAN clients would need the internet and would leak the service list to a CDN on every visit.

### One colour via CSS mask, monochrome variants first
Fetched icons are drawn as a `<span>` with `mask-image: url(/icons/...)` and `background: currentColor`. This keeps the EVA one-colour look and the red-when-down state. A mask uses only the alpha channel, so a full-colour badge logo (most *arr apps) turns into a plain disc. Checked against the owner's 12 services: selfh.st publishes monochrome `-light` variants for 9 of them and they read well; Dashboard Icons has a `-light` variant for only Glances. So the server tries `<name>-light.svg`, `<name>.svg`, `<name>-light.png`, `<name>.png` in that order, and the README recommends `sh-` over `hl-`. Chaptarr has no monochrome icon in either set; `mdi-bookshelf` is suggested.

### SVG safety
Icon responses carry `Content-Security-Policy: default-src 'none'; style-src 'unsafe-inline'` and `X-Content-Type-Options: nosniff`, so a fetched SVG opened directly cannot run script.

## Open Questions

- One colour for all icons (chosen) vs. an option to show fetched icons in their own colours.
- Cache folder default is the temp dir; a compose volume is documented but not added by default.
- Modlist has no icon in any set; `mdi-puzzle` is suggested.
- Dashboard Icons without a `-light` variant may show as discs; an opt-in full-colour mode could be added later.
