# Tasks

## 1. Tests for the existing rules

- [x] 1.1 Add Kuma fixtures in `app/server/__fixtures__/` (status page, heartbeats: nominal, incident, maintenance, empty, unknown status) from the mock's answers, and verify each parses as JSON
- [x] 1.2 Write `app/server/kuma-normalize.test.ts` with one test per kuma-status scenario that the parsers own (state mapping, maintenance as up, streak start, 48 beats, incident, missing `publicGroupList`), and verify `npm test` passes
- [x] 1.3 Write `app/server/config.server.test.ts` covering each dashboard-config scenario (defaults, required fields, URL check, duplicates incl. duplicate of an invalid service, all problems in one error, monitor `false`, hosts, internet) plus one `getConfig` temp-file read, and verify `npm test` passes
- [x] 1.4 Write `app/server/glances-parse.test.ts` (busiest interface, named interface, missing disk → null, network percent) and `app/lib/status.test.ts` (overall down/degraded/nominal, summary figures), and verify `npm test` and `npm run typecheck` pass

## 2. Setup check

- [x] 2.1 Write `scripts/check-kuma.mjs` per the setup-check spec, importing the app's parsers from the `.ts` sources; verify against the mock (`SCENARIO=nominal`) that it prints OK and exits 0
- [x] 2.2 Verify the failure scenarios against the mock and exit codes: wrong `STATUS_SLUG`, unreachable `KUMA_URL`, a misspelt service monitor (with suggestion), a missing disk, an unreachable Glances, and two problems at once reported together
- [x] 2.3 Verify the check never writes: run it with the config file read-only and confirm only GET requests reach the mock

## 3. Container and compose

- [x] 3.1 Move `simple-icons` to `dependencies`, add `Dockerfile` and `.dockerignore`; verify `docker build` succeeds and the image has no `services.yaml`, runs as `node`, and contains no devDependencies
- [x] 3.2 Add `docker-compose.yml` and `.env.example`; with the mock on the host, verify `docker compose up -d` serves the dashboard on port 8088, the container turns healthy, `docker compose up` without `KUMA_URL` refuses with a message naming it, and a config edit shows after `docker compose restart`
- [x] 3.3 Verify inside the container: `docker compose exec dashboard npm run check:kuma` runs; writing to `/config/services.yaml` fails; with no config mounted the log names the missing path and the page answers HTTP 500; `TZ` changes the container's local time
- [x] 3.4 Change the sample `services.yaml` Glances addresses to LAN placeholders and verify `npm run typecheck` and the config tests still pass

## 4. Publishing

- [x] 4.1 Add `.github/workflows/ci.yml` (typecheck, tests, spec validation, image build and smoke test on every push); verify with `actionlint` and by running the smoke test steps locally against the built image
- [x] 4.2 Publish on GitHub Releases (`version`, `major.minor`, `latest` unless pre-release), `edge` from `main`, branch tag on manual runs; update compose, `.env.example` and README; verify with `actionlint` and by reading the metadata tag rules against the deployment spec scenarios

## 5. Design match

- [x] 5.1 Screenshot the app against the mock in the incident, nominal, Kuma-unreachable and 1280-wide states, compare each with its canvas board, and fix differences; verify the incident page right after a server start matches the board's layout with the CPU placeholder framed at chart height

## 6. README

- [x] 6.1 Write `README.md` (what it is, NUC install, Glances on NUC and DS420+, `services.yaml`, running the check, updating and pinning, GHCR login, development with the mock and tests, pointer to AGENTS.md); verify every command in it runs as written against the mock or is marked as NUC-only

## 7. Final checks

- [x] 7.1 Run `npm run typecheck`, `npm test` and `npx openspec validate --all --strict`, and verify all pass

## Workflow follow-up

- After merging to `main`, confirm the workflow published `ghcr.io/briggsyj/eva-dashboard:latest`.
- On the NUC, install with compose and run the check against the real Kuma and Glances; turn any mismatches into a follow-up change with real fixtures.
- Archive the change with `/openspec-archive-change`.
