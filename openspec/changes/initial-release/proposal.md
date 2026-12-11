# Proposal

## Why

The dashboard works against the mock, but it cannot yet be installed on the NUC, it has never been checked against the real Uptime Kuma status page or real Glances answers, it has no tests, and nobody but its author knows how to set it up. This change makes it a first release that the owner can install, check and maintain.

## What Changes

- A GitHub Actions CI that checks every push and, on `main` and version tags, publishes a smoke-tested container image to GitHub Container Registry.
- A `docker-compose.yml` for the NUC that pulls that image, serves the dashboard on port 8088, mounts `services.yaml` read-only, and takes `KUMA_URL` and `STATUS_SLUG` from the environment. Uptime Kuma and the NUC's Glances already run elsewhere and are reached by LAN address; the compose file does not run them.
- `scripts/check-kuma.mjs` (already named by `npm run check:kuma`): a one-shot check, run on the LAN or inside the container, that loads `services.yaml`, reads the real status page and heartbeats, reads each machine's Glances, and reports anything the dashboard would get wrong: a missing status page, config monitor names not on the page, Glances fields the app expects but does not find.
- Vitest tests for Kuma parsing, config parsing and overall status, using fixtures; `npm test` passes.
- A README: what the dashboard is, how to write `services.yaml`, how to install on the NUC and the DS420+, how to run the check, and how to develop against the mock.
- The sample `services.yaml` Glances addresses change from `127.0.0.1` to LAN placeholders, since `127.0.0.1` inside the container is the container itself.

## Capabilities

### New Capabilities

- `deployment`: how the dashboard is packaged, published and run on the NUC: image, published port, config mount, environment, health check and restart.
- `setup-check`: the one-shot command that checks a real Kuma status page, `services.yaml` and Glances endpoints against what the dashboard expects, and reports problems with a pass/fail exit code.

### Modified Capabilities

None. The app's behaviour stays as specified; the tests and README record it, they do not change it.

## Impact

- New files: `Dockerfile`, `.dockerignore`, `docker-compose.yml`, `.env.example`, `.github/workflows/ci.yml`, `scripts/check-kuma.mjs`, `app/**/*.test.ts` with fixtures, `README.md`.
- `package.json`: `simple-icons` moves to `dependencies`, because the server reads it at run time and the image installs production dependencies only.
- `services.yaml`: sample Glances addresses only.
- External: a public or private GHCR package `ghcr.io/briggsyj/eva-dashboard`; if private, the NUC needs `docker login ghcr.io` once.
- No change to the app's routes, API shapes or UI.
