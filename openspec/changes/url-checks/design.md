# Design

## Context

Every status consumer (tiles, banners, outage cards, map, internet panel, terrain) looks up a `MonitorView` by name in `/api/status`. URL checks plug in by producing `MonitorView`s too.

## Decisions

- **One status list.** `getStatus()` returns Kuma's monitors plus one `MonitorView` per URL check. Each `MonitorView` gains `ref`, the look-up key: a Kuma monitor's `ref` is its name; a check's is `check:service:<name>`, `check:host:<name>` or `check:internet`, so it can never clash with a Kuma name. The config's `monitor` for a checked entry is that `ref`. Display stays on `name` (the service, host or internet label).
- **Probe** with `node:http`/`node:https` (not `fetch`) so certificate checks can be turned off per request (`rejectUnauthorized: false`). GET, `user-agent: eva-dashboard`, response time = time to the response headers; the body is discarded. Redirects are not followed: a 3xx is an answer, so it is up.
- **States:** last result up -> 1; last result failed and the one before was up (or none) -> 2 pending; two or more failures in a row -> 0 down. Beat history uses the same rule per result. Before the first result: 2 with "Not checked yet"; the first round starts at server start and the first `getStatus()` waits for it (bounded by the 8 s timeout).
- **Uptime** = share of kept results that were up (up to 100 minutes), shown where Kuma's 24 h uptime is.
- **Ids** 900 + index, for the hex-field tags.
- **Schedule:** one timer for all checks every `CHECK_INTERVAL_MS` (default 60000), started once per process; checks run in parallel.
- **Kuma optional:** `KUMA_URL` empty or unset -> no Kuma requests, `ok: true`. Compose passes `KUMA_URL` without `:?`.

## Risks

- Unverified TLS: only a status code is read and nothing is sent, so a man-in-the-middle can at most fake "up". LAN-only app.
- An HTTPS round trip includes DNS, TCP and TLS, so internet latency reads higher than an ICMP ping; `warn_ms` may need raising.

## Open Questions

None.
