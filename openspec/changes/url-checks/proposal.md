# Proposal

## Why

All status comes from Uptime Kuma today. Some things on the dashboard have no Kuma monitor and shouldn't need one: a static site on GitHub Pages (Collage Creator), the home router, and the outgoing internet check. The dashboard can check a URL itself and show the result in the same states as a Kuma monitor.

## What Changes

- New optional `check:` on services, hosts and the `internet:` block. The dashboard's server requests that URL every 60 seconds and turns the answer into the usual states. It is opt-in per entry, and an entry with `check:` does not use Kuma.
  - Services: `check: url` checks the tile's own `url`; `check: "https://…"` checks another URL.
  - Hosts and `internet:`: `check: "https://…"`.
- Up = any HTTP answer below 500 (a 401 or 403 login page is up). Down = 5xx, timeout (8 s) or no connection. One failure reads as PENDING and two in a row as DOWN, like Kuma's retries. TLS certificates are not verified, since only reachability is checked (routers often have self-signed certificates).
- The last 100 results are kept in memory, so checked entries get a ping, uptime, beat history and terrain hill like Kuma monitors. History restarts with the container.
- Kuma becomes optional: with `KUMA_URL` unset, the dashboard runs on URL checks alone.
- The setup check runs each URL check once and reports it.
- The sample config uses `check: "https://1.1.1.1"` (Cloudflare) for the internet panel.
- `openspec/config.yaml`: status comes from Kuma's public endpoints *or* opt-in URL checks.

## Capabilities

### New Capabilities

- `url-checks`: how a URL is checked, how results map to states, schedule and history.

### Modified Capabilities

- `dashboard-config`: `check` on services, hosts and internet.
- `kuma-status`: Kuma is optional; status merges Kuma monitors and URL checks.
- `setup-check`: URL checks are run and reported; Kuma is skipped when not configured.
- `deployment`: `KUMA_URL` no longer required by compose.

## Impact

- New `app/server/url-check.ts` (probe and state logic) and `app/server/checks.server.ts` (schedule); `config.server.ts`, `kuma.server.ts`, `home.tsx`, `SystemSection.tsx`, `Terrain.tsx` (look-ups by key), `scripts/check-kuma.mjs`, mock, docs, samples, Dockerfile (copies the new file for the setup check).

## Questions and answers

1. Option name? **`check: url`** for the tile's own URL; a URL string for another address (John, 16 Dec).
2. What counts as up? **Any HTTP answer below 500; 5xx, timeout or no connection is down** ("if that is technically correct, sure").
3. Timing? **Every 60 s, 8 s timeout; one failure PENDING, two DOWN** (yes).
4. History? **Last 100 results in memory, reset on restart** (yes).
5. Which entries? **Services, the router (a host) and the internet check** (John widened it from services only). His router is `https://192.168.72.1:8443`.
6. Internet: replace Kuma or add an option? **Replace** in his config (NextDNS); the project default is Cloudflare.
