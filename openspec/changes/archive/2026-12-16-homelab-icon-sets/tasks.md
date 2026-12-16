# Tasks

## 1. Config

- [x] 1.1 Parse icon prefixes (`si-`/none, `mdi-`, `hl-`, `sh-`) in `parseConfig`; resolve `si`/`mdi` to a path, `hl`/`sh` to `/icons/<set>/<name>`; warn and use the placeholder for unknown or malformed names
- [x] 1.2 Add `@mdi/js` to dependencies
- [x] 1.3 Tests for each prefix, case-insensitivity, unknown names and malformed names

## 2. Remote icons

- [x] 2.1 Write `app/server/icons.server.ts`: fetch from jsDelivr (SVG, then PNG), type and size checks, memory and disk cache, retry after failure
- [x] 2.2 Add the `/icons/:set/:name` route, limited to icons in `services.yaml`, with CSP and nosniff headers; warm the cache from the home loader
- [x] 2.3 Tests for the fetcher with a stubbed `fetch`

## 3. Page and docs

- [x] 3.1 Draw fetched icons as a one-colour mask in the quicklink tile
- [x] 3.2 Update README, `services.yaml`, `mock/services.yaml` and THIRD_PARTY_NOTICES
- [x] 3.3 Run against the mock and look at the page; `npm run typecheck` and `npm test` pass
