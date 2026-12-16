# Design

## Decisions

- The repository keeps `services.yaml` at its root (dev default `CONFIG_PATH=./services.yaml`); the README downloads it into `config/`.
- Folder mount stays `:ro`: the app only reads it.

## Open Questions

None.
