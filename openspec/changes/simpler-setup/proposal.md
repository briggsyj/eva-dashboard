# Proposal

## Why

John asked for a pass over the compose file and services.yaml to make configuration more intuitive without losing anything (16 Dec). Pain points: one mount line per file (services.yaml, then favicon.svg), Kuma required even when unused, settings repeated in compose and `.env`, a health check repeated in compose and the image, a setup command named after Kuma only, and a sample services.yaml whose comments are hard to scan.

## What Changes

- Compose mounts a `config/` folder read-only at `/config` (services.yaml, favicon and any later files) instead of single files. Single-file mounts keep working, since `CONFIG_PATH` is unchanged. A folder mount is also what live reload needs (editors replace files on save).
- Compose passes `.env` as a whole (`env_file`), with no `environment:` block; `.env` is optional; `KUMA_URL` is optional (see `url-checks`).
- The host port is `EVA_PORT` (default 8088).
- The compose health check is dropped; the image's own is identical.
- `npm run check` is the setup check's name; `check:kuma` stays as an alias.
- Sample `services.yaml` reorganised into page, internet, machines and quicklinks sections, with the status sources explained once at the top.

## Capabilities

### Modified Capabilities

- `deployment`: compose service and config mount.
- `setup-check`: command name.

## Impact

- `docker-compose.yml`, `.env.example`, `services.yaml`, README, docs. No app behaviour change.

## Questions and answers

1. Scope? "Do a pass of the compose file and services.yml for where configuration could be made more intuitive maintaining existing functionality" (John, 16 Dec). No further questions: every change keeps the old setup working.
