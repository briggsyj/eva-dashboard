# Development

How to run eva-dashboard locally, how CI builds the image, and how to cut a release. For running it on a server, see the [README](../README.md). For how changes are proposed and reviewed, see [CONTRIBUTING.md](../CONTRIBUTING.md).

## Local setup

Needs Node 22.18 or newer.

```bash
npm ci
```

Run a mock Kuma and mock Glances (they use `mock/services.yaml`), then the app against them, in two terminals:

```bash
npm run mock:kuma
```

```bash
npm run dev:mock
```

Switch the mock between `nominal`, `incident` and `offline` while it runs:

```bash
curl 'localhost:3399/__scenario?name=incident'
```

Checks:

```bash
npm run typecheck
```

```bash
npm test
```

The setup check also works against the mock:

```bash
MOCK_GLANCES_PASSWORD=mock CONFIG_PATH=mock/services.yaml KUMA_URL=http://127.0.0.1:3399 npm run check:kuma
```

Changes are planned with [OpenSpec](https://github.com/Fission-AI/OpenSpec) before they are built: see [AGENTS.md](../AGENTS.md). How the app behaves is specified in [openspec/specs/](../openspec/specs/).

## CI and images

[`.github/workflows/ci.yml`](../.github/workflows/ci.yml) runs on every push and pull request:

1. **Typecheck, tests, specs**: `npm run typecheck`, `npm test`, `openspec validate --all --strict`.
2. **Docker image**: builds the image and smoke-tests it (starts with a config, turns healthy, serves the page, runs as non-root).
3. **Publish** to `ghcr.io/briggsyj/eva-dashboard`, only when everything above passed:

| Trigger | Tags |
| --- | --- |
| GitHub Release `v1.2.3` published | `1.2.3`, `1.2`, `latest`, `sha-<short>` |
| GitHub pre-release `v1.3.0-rc.1` | `1.3.0-rc.1`, `sha-<short>` |
| push to `main` | `edge`, `sha-<short>` |
| **Run workflow** on a branch (Actions tab) | `<branch>`, `sha-<short>` |

To try a branch on your server, run the workflow on it, then set `EVA_TAG=<branch>` (slashes become `-`, e.g. `claude-initial-release`) and `docker compose pull && docker compose up -d`.

## Releasing

**Easiest:** **Actions → Release → Run workflow** on `main`, enter a version such as `1.0.0` (no `v`), and optionally notes. It runs the CI checks, publishes the image as `1.0.0`, `1.0` and `latest`, then creates the `v1.0.0` tag and GitHub Release. Tick **prerelease** for something like `1.1.0-rc.1`, which does not move `latest`. Nothing is released if a check fails. From a terminal: `gh workflow run release.yml -f version=1.0.0`.

**By hand:** **Releases → Draft a new release**, create a tag such as `v1.0.0` on `main`, and **Publish release**. CI tests that commit, builds the image and publishes `1.0.0`, `1.0` and `latest`. Tick **Set as a pre-release** to publish only `1.0.0-rc.1` (for example) without moving `latest`.

Each release's image is tested by CI before `latest` moves, so people who pull `latest` only ever get a release that passed.
