# Proposal

## Why

`services.yaml` is read at runtime from the `/config` mount, but only once: every edit needs `docker compose restart`. John wants it to work like Caddy with a Caddyfile: save the file and the dashboard picks it up, keeping the running config when the new one is broken.

## What Changes

- The server watches `services.yaml` and the favicon file named in it, and reloads within a few seconds of a save.
- A new file is parsed and validated first. Only a valid file replaces the running config. An invalid one is logged with all its problems, and the dashboard keeps the last good config and shows a "config error" notice until the file is fixed.
- If the file is invalid when the server starts, the server keeps watching, and fixing the file brings the dashboard up without a restart.
- Open tabs update by themselves: the status poll carries a config version, and the page reloads its data when the version changes (within one poll, at most 60 s).
- On reload, Glances sampling restarts with the new machine list, the favicon and home-screen icon caches are cleared, and URL checks follow the new `check:` list (they already restart when the list changes).
- The footer says "APPLIES LIVE" instead of "RESTART TO APPLY".

## Capabilities

### Modified Capabilities

- `dashboard-config`: config file lifetime (live reload, last good config, error notice).

## Impact

- `app/server/config.server.ts` (watcher, versioned state), `app/entry.server.tsx`, `app/server/glances.server.ts` (restart sampling), `app/server/favicon.server.ts` (cache reset), `app/routes/api.status.ts` (version header), `app/routes/home.tsx` (auto refresh, notice, footer).
- `openspec/config.yaml` context line about reading the file once.
- Docs: a "Live reload" section in `docs/configuration.md`. Compose and its folder mount are handled by the url-checks change in the same release.

## Questions and answers

1. Should open tabs update by themselves, or is "applies on next refresh" enough? **Update by themselves, within 60 seconds, from the dashboard backend** (John, 16 Dec).
2. Add Caddy-style live reload? **Yes, implement it in the bundled release** (John, 16 Dec).
