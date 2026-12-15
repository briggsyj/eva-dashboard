# Design

## Context

The app is a React Router v7 SSR build served by `react-router-serve` (`npm start`), which listens on `PORT` (default 3000). The server reads `CONFIG_PATH`, `KUMA_URL`, `STATUS_SLUG`, `POLL_PAGE_MS`, `POLL_HEARTBEAT_MS`, `POLL_SYSTEM_MS` and `SYSTEM_SAMPLE_MS`. `config.server.ts` imports `simple-icons` at run time, but it is a devDependency. The parsers (`kuma-normalize.ts`, `glances-parse.ts`, `parseConfig`) and `lib/status.ts` are pure and import only types through `~/`. Vitest is installed and configured for `app/**/*.test.ts`; there are no tests. Uptime Kuma and the NUC's Glances already run and are reached by LAN address (owner's answer). Images go to GHCR via GitHub Actions (owner's answer).

## Goals / Non-Goals

**Goals:**
- One `docker compose up -d` on the NUC, then `docker compose pull && docker compose up -d` to update.
- A check the owner runs once after setup, and again after changing Kuma or `services.yaml`.
- Tests that pin the parsing and status rules in the specs, so later changes cannot drift silently.

**Non-Goals:**
- Running Kuma or Glances from this compose file.
- Reverse proxy, TLS, auth: the app stays LAN/Tailscale-only.
- arm64 images: the NUC is amd64.
- Tests of React components or the page layout.

## Decisions

### Image: multi-stage `node:22-bookworm-slim`
Stage 1 runs `npm ci` and `npm run build`; stage 2 runs `npm ci --omit=dev` and copies `build/`, `package*.json`, `scripts/`, and the parser sources the check imports (`app/server/{config.server,kuma-normalize,glances-parse}.ts`, `app/lib/`). It runs as the image's `node` user with `NODE_ENV=production`, `PORT=8088` and `CONFIG_PATH=/config/services.yaml`.
- Node 22 matches the dev machine and strips TypeScript types without flags, which the check relies on.
- Debian slim over Alpine: no musl surprises; size is not a concern on the NUC.
- Node's bundled ICU carries its own time-zone data, so `TZ` works without installing `tzdata`.
- Alternative considered: bundling everything into the server build with `ssr.noExternal`. Rejected: moving `simple-icons` to `dependencies` is a one-line fix and keeps the build standard.

### Port 8088 inside and out
`PORT=8088` in the image and `8088:8088` in compose, so the port in logs, health check and README is the same number everywhere.

### Compose
- `image: ghcr.io/briggsyj/eva-dashboard:latest`, `restart: unless-stopped`, `env_file: .env`, `environment:` with `KUMA_URL: ${KUMA_URL:?set KUMA_URL in .env}` so a missing setting stops `up` with a clear message.
- `./services.yaml:/config/services.yaml:ro`.
- Health check: `node -e "fetch('http://127.0.0.1:8088/healthz').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"`, every 30 s, timeout 5 s, 3 retries. No curl in the slim image, and node is already there.
- A commented `build: .` line for building on the NUC without GHCR, and `EVA_TAG` in `.env` to pin a version.
- The sample `services.yaml` uses `nuc.lan`/`nas.lan` Glances addresses; the mock and `npm run dev:mock` use `mock/services.yaml`, which keeps the `127.0.0.1` addresses the mock serves.
- Alternative considered: `network_mode: host`. Rejected: not needed, since Kuma and Glances are reached by LAN address.

### Publishing: one GitHub Actions workflow
`.github/workflows/ci.yml` ("CI") runs on every push, pull request, published GitHub Release and manual run. Job `check`: `npm ci`, typecheck, tests, `openspec validate --all --strict`. Job `image` (after `check`): builds with Buildx and GHA layer cache, loads the image and smoke-tests it (healthy, `/healthz`, page 200, non-root, no baked-in config). It publishes only for releases, `main` and manual runs, logging in with `GITHUB_TOKEN` (`packages: write`). `docker/metadata-action` sets the tags (with `latest=false` flavour, so `latest` is only ever set explicitly, for non-pre-release releases) and the `org.opencontainers.image.source` label, which links the package to the repository.
- `latest` follows releases, not `main` (owner's answer), so the server only moves when a release is cut; `edge` gives the tip of `main` for anyone who wants it.
- Releases trigger on `release: published`, not on tag pushes, so drafting a release and publishing it is the one action that ships; tags pushed without a release build nothing extra.
- Alternative considered: publishing every branch. Rejected: clutters the package; a manual run covers testing a branch on the server.

### CPU panel placeholder
The design boards were shot after CPU history had built up; a fresh server shows the placeholder for its first two samples (up to 20 s by default), and the bare text let the SYSTEM grid collapse. The placeholder now uses the framed `host-box` style already used for the disk placeholder, at the chart's measured height (349 px), so the layout is the same either way.

### Check script reuses the app's parsers
`scripts/check-kuma.mjs` imports `parseConfig`, `parsePage`, `parseHeartbeats` and `parseGlances` straight from the `.ts` sources using Node 22's type stripping, so it can never disagree with the app about what a field or a rule means. Its own logic is only: fetch (8 s timeout, as the app), compare names, look for the raw fields the parsers read, and print. Monitor names must match exactly, as the page matches them. "Closest name" is a case-insensitive edit-distance pick, shown only when it is close, so a case-only slip gets the right spelling suggested.
- Output is plain text with `OK` / `WARN` / `FAIL` per line and a final summary; exit 1 on any FAIL. `WARN` (unlisted monitors, unknown icon slugs) never fails; the busiest network interface is shown as a hint when none is set.
- Alternative considered: a separate JS copy of the parsing. Rejected: two copies drift.

### Tests: fixtures beside the code
`app/server/kuma-normalize.test.ts`, `app/server/config.server.test.ts`, `app/server/glances-parse.test.ts` and `app/lib/status.test.ts`, with fixtures in `app/server/__fixtures__/` as JSON taken from the mock's answers (and, once the check has run on the LAN, trimmed real answers). Each scenario in the kuma-status, dashboard-config and status-dashboard "Overall state" requirements gets a test named after it. `config.server.test.ts` tests `parseConfig` only; `getConfig`'s file reading is covered by one test with a temp file.

### README
Sections: what it is (one screenshot from the design canvas or the mock), install on the NUC (compose, `.env`, `services.yaml`), Glances on the NUC and DS420+ (the compose snippet given earlier), writing `services.yaml`, running the check, updating, and developing (mock, `npm run dev`, tests, OpenSpec workflow pointer to AGENTS.md).

## Risks / Trade-offs

- [Real Kuma or Glances fields differ from the docs the parsers were written from] → the check exists for exactly this; fix parsers through a later change with real fixtures.
- [GHCR package is private by default for a private repo] → README covers `docker login ghcr.io` with a read-only token, or making the package public.
- [`latest` moves under the NUC] → README recommends pinning a version tag once one exists.
- [Type stripping is new in Node 22] → the image pins Node 22; the check fails loudly if run on older Node.
- [Sample `services.yaml` committed with LAN placeholders could be mistaken for working config] → placeholders use `nuc.lan`/`nas.lan` and the README says to edit them.

## Migration Plan

1. Merge; the workflow publishes `latest`.
2. On the NUC: copy `docker-compose.yml`, `.env.example` → `.env`, and `services.yaml` into a folder; `docker compose up -d`.
3. `docker compose exec dashboard npm run check:kuma`; fix whatever it reports.
4. Rollback: `docker compose down`; nothing else on the NUC is touched.

## Open Questions

- Should the GHCR package be public? Either works; the README covers both.
