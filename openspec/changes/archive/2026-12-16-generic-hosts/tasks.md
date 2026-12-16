# Tasks

## 1. Host groups

- [x] 1.1 Parse optional `group` on hosts in `config.server.ts`, expose it on `HostView`, and pass it to the page
- [x] 1.2 Draw grouped hosts as clusters in `SystemSection` (group on nodes, hub links)
- [x] 1.3 Tests for `group` parsing
- [x] 1.4 With three or more hosts, give the map and the per-machine tiles a full row each

## 2. Generic docs and examples

- [x] 2.1 README: feature table, diagram, install, Glances section (generic NAS note), config example, check output, updating
- [x] 2.2 Sample `services.yaml`, `.env.example`, `docker-compose.yml` comments, `config.server.ts` comments, `openspec/config.yaml`
- [x] 2.3 Neutral names in tests

## 3. Mock

- [x] 3.1 Load profiles derived from the host name in `mock/kuma.mjs`
- [x] 3.2 `mock/services.yaml` with four hosts: a two-host group, a storage box, one without Glances

## 4. Check

- [x] 4.1 `npm run typecheck`, `npm test`, `npx openspec validate --all --strict`
- [x] 4.2 Run against the mock and look at the map with and without a lost host
- [x] 4.3 Retake `docs/screenshot.png` from the mock
