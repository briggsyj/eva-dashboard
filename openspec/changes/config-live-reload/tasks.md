# Tasks

## 1. Server

- [x] 1.1 Versioned config state in `config.server.ts`: current good config, version, last error; `reloadConfig()`; change listeners
- [x] 1.2 Poll `services.yaml` and the favicon file every 2 s; reload once a change is stable
- [x] 1.3 Start the watcher at server start, also when the first read fails
- [x] 1.4 Restart Glances sampling with the new hosts; reset favicon caches
- [x] 1.5 Tests: valid edit, invalid edit keeps last good, recovery, invalid at start, favicon change

## 2. Page

- [x] 2.1 `/api/status` sends `X-Config-Version` and `X-Config-Error`
- [x] 2.2 The page revalidates when the version changes and shows a config-error notice
- [x] 2.3 Footer: "EDIT services.yaml · APPLIES LIVE"

## 3. Docs and checks

- [x] 3.1 "Live reload" section in `docs/configuration.md`; `openspec/config.yaml` context line
- [x] 3.2 Typecheck, tests; edit the mock config while `npm run dev:mock` runs and watch an open tab follow
