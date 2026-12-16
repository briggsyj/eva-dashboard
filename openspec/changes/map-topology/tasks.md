# Tasks

## 1. Config

- [x] 1.1 Parse top-level `network` (default `HOME-NET`) and host `kind` and `via` in `config.server.ts`; expose `kind` and `via` on `HostView`
- [x] 1.2 Reject `via` naming an unknown host, the host itself, or forming a loop
- [x] 1.3 Tests for parsing and validation

## 2. Map

- [x] 2.1 Label the centre node and hero nameplate from `network`
- [x] 2.2 Pass `kind` to map nodes; draw `via` links, hubs and clusters in `SystemSection`
- [x] 2.3 Mock config uses `network`, `kind` and `via`; check the map against the mock

## 3. Docs

- [x] 3.1 README config section and sample `services.yaml`
