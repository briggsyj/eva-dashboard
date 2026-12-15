# Tasks

## 1. Check the specs against the running app

- [x] 1.1 Check `dashboard-config` against `app/server/config.server.ts` and `services.yaml`: load a copy of `services.yaml` with a bad URL, a duplicate name and a missing group, and verify the single error lists all three with the count
- [x] 1.2 Check `kuma-status` against `app/server/kuma.server.ts` and `kuma-normalize.ts`: with the mock (`SCENARIO=incident`), verify `/api/status` lists Immich down with a streak start and 48 beats, then switch the mock to `offline` and verify `/api/status` still answers 200 with `ok: false`, the error and the last monitors
- [x] 1.3 Check `host-metrics` against `app/server/glances.server.ts` and `glances-parse.ts`: with the mock, verify `/api/system` returns NUC and NAS readings, a growing CPU history and the sample interval
- [x] 1.4 Check `status-dashboard` against the running page in the nominal, incident and offline mock scenarios: verify each requirement's scenarios are visible as written (alert band only when something is down, outage timers, NO MONITOR and UNLISTED tiles, stale dimming, `/healthz`)
- [x] 1.5 Correct any spec wording that does not match what the app does (the specs record current behaviour; do not change code), then verify `npx openspec validate baseline-dashboard-spec --strict` passes

## Workflow follow-up

- Decide the Open Questions in design.md in later changes, if wanted.
- Archive the change with `/openspec-archive-change` to create `openspec/specs/`, then verify `npx openspec list --specs` shows the four capabilities.
