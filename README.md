<div align="center">

# 総合監視 · EVA-DASHBOARD

**One page for the whole house: every service a tap away, and a glance tells you if anything is down.**

[![CI](https://github.com/briggsyj/eva-dashboard/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/briggsyj/eva-dashboard/actions/workflows/ci.yml)
[![Image](https://img.shields.io/badge/ghcr.io-eva--dashboard-2496ED?logo=docker&logoColor=white)](https://github.com/briggsyj/eva-dashboard/pkgs/container/eva-dashboard)
[![Node](https://img.shields.io/badge/node-22-5FA04E?logo=nodedotjs&logoColor=white)](https://nodejs.org)
[![React Router](https://img.shields.io/badge/React_Router-7-CA4245?logo=reactrouter&logoColor=white)](https://reactrouter.com)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)](tsconfig.json)
[![Tests](https://img.shields.io/badge/tests-vitest-6E9F18?logo=vitest&logoColor=white)](app/server)
[![Specs](https://img.shields.io/badge/specs-OpenSpec-F7931E)](openspec/specs)
[![Status](https://img.shields.io/badge/status-Uptime_Kuma-5CDD8B?logo=uptimekuma&logoColor=white)](https://github.com/louislam/uptime-kuma)
[![Metrics](https://img.shields.io/badge/metrics-Glances-E05A2A)](https://github.com/nicolargo/glances)
[![License](https://img.shields.io/badge/license-GPL--3.0-blue)](LICENSE)

<img src="docs/screenshot.png" alt="The dashboard with every service up" width="900">

</div>

---

## ⚡ At a glance

| | |
| --- | --- |
| 🔗 **Quicklinks** | Every service in `services.yaml`, grouped, with its icon and a status light. Built for the household, not just the admin. |
| 🚨 **Alerts that mean it** | When something is down, an alert band names it, the hex field goes into breach and a timer counts how long it has been down. |
| 📡 **Uptime Kuma, read only** | Status comes from a public Kuma status page, read on the server. Kuma itself is never changed. |
| 🖥️ **Machines** | Any number of machines (mini PCs, Pis, NAS boxes, cluster nodes, VMs) on a live map, grouped into clusters if you like, with CPU history, RAM, disk and network from Glances. |
| 🛟 **Fails soft** | If Kuma drops out, the page keeps the last good state, dims it and says so. The links keep working. |
| 🩺 **Setup check** | One command tells you what the dashboard would get wrong: wrong slug, misspelt monitor names, missing disks, unreachable Glances. |

## 🧭 How it fits together

```mermaid
flowchart LR
  B["Browser<br/>(any device on the LAN / Tailscale)"] -->|":8088"| D["eva-dashboard<br/>container on any Docker host"]
  D -->|"public status page<br/>/api/status-page/&lt;slug&gt;"| K["Uptime Kuma"]
  D -->|"REST API v4/v5 :61208"| G1["Glances on machine 1"]
  D -->|"REST API v4/v5 :61208"| G2["Glances on machine 2"]
  D -.->|"…one per machine"| GN["Glances on machine N"]
  Y[("services.yaml<br/>(read-only mount)")] --> D
  GH["GitHub Release → CI"] -->|"push :latest"| R[("ghcr.io")]
  R -->|"docker compose pull"| D
```

## 🚀 Install

Run it on any machine with Docker and Compose. You need a **published** Uptime Kuma status page that lists your monitors, and [Glances](#-glances) on each machine you want metrics for.

**1. Make a folder with the three files** (`docker-compose.yml`, `.env.example`, `services.yaml`). Download them from GitHub, or copy them from a checkout:

```bash
mkdir -p ~/eva-dashboard && cd ~/eva-dashboard
```

**2. Create `.env`** and set `KUMA_URL` (Kuma's LAN address), `STATUS_SLUG` (the last part of the status page's URL) and `TZ`:

```bash
cp .env.example .env && nano .env
```

**3. Edit `services.yaml`**: your services, machines and their Glances addresses. See [Writing services.yaml](#-writing-servicesyaml).

**4. Start it.** `latest` exists once the first release is published (see Releasing below); before that, set `EVA_TAG=edge` in `.env`.


```bash
docker compose up -d
```

The dashboard is at `http://<docker-host>:8088/` and comes back by itself after a reboot.

**5. Check the setup:**

```bash
docker compose exec dashboard npm run check:kuma
```

### 🔄 Updating

`latest` is the newest GitHub release. When a new release is out, on the machine that runs the dashboard:

```bash
docker compose pull && docker compose up -d
```

To stay on one release, set `EVA_TAG=1.0.0` (for example) in `.env`. To run the tip of `main` before it is released, set `EVA_TAG=edge`.

### 🏷️ Releasing

**Easiest:** **Actions → Release → Run workflow** on `main`, enter a version such as `1.0.0` (no `v`), and optionally notes. It runs the CI checks, publishes the image as `1.0.0`, `1.0` and `latest`, then creates the `v1.0.0` tag and GitHub Release. Tick **prerelease** for something like `1.1.0-rc.1`, which does not move `latest`. Nothing is released if a check fails. From a terminal: `gh workflow run release.yml -f version=1.0.0`.

**By hand:** **Releases → Draft a new release**, create a tag such as `v1.0.0` on `main`, and **Publish release**. CI tests that commit, builds the image and publishes `1.0.0`, `1.0` and `latest`. Tick **Set as a pre-release** to publish only `1.0.0-rc.1` (for example) without moving `latest`.

### ✏️ Changing services.yaml

Edit it, then:

```bash
docker compose restart
```

No rebuild or pull is needed. If the file has a mistake, the page shows an error and `docker compose logs dashboard` lists every problem at once.

## 📈 Glances

The dashboard reads Glances' REST API on port 61208, version 5 or 4: it finds out which each machine serves by itself. Run it on each machine you want metrics for and use each machine's **LAN address** in `services.yaml`, including the machine that runs the dashboard: inside the container, `127.0.0.1` is the container itself. Machines without Glances still appear on the map with their Kuma status.

<details>
<summary><b>Glances on a Linux machine with Docker</b></summary>

```yaml
services:
  glances:
    image: nicolargo/glances:latest
    container_name: glances
    restart: unless-stopped
    pid: host
    network_mode: host
    environment:
      GLANCES_OPT: "-w"
    volumes:
      - /var/run/docker.sock:/var/run/docker.sock:ro
```

</details>

<details>
<summary><b>Glances on a NAS</b> (Synology, QNAP, TrueNAS, Unraid…)</summary>

Most NAS systems can run the same compose in their container app (Synology Container Manager, QNAP Container Station, TrueNAS or Unraid apps). Glances only sees the disks mounted into its container, so add the data volume you want reported, read-only, at the same path:

```yaml
    volumes:
      - /var/run/docker.sock:/var/run/docker.sock:ro
      - /path/to/data:/path/to/data:ro    # e.g. /volume1 on Synology, /mnt/tank on TrueNAS
```

Then set that machine's `disk:` to the same path in `services.yaml`. In a browser, `http://<machine-ip>:61208/api/5/quicklook` (Glances 5) or `/api/4/quicklook` (Glances 4) should return JSON. Glances' `--password` login is not supported, so run it without one on your LAN.

</details>

## 📝 Writing services.yaml

The file in this repository is a commented example. In short:

```yaml
title: HOME // STATUS                 # optional

internet:                             # optional: a Kuma ping monitor drives the latency panel
  monitor: Cloudflare 1.1.1.1
  label: 1.1.1.1
  warn_ms: 100

network: HOME-NET                     # optional: the label of the map's centre

hosts:                                # optional: any number of machines, any names
  - { name: switch, kind: switch }    # status only, no Glances
  - { name: pve-1, kind: server, glances: "http://192.168.1.10:61208", via: switch }
  - { name: pve-2, kind: server, glances: "http://192.168.1.11:61208", via: switch }
  - { name: storage, kind: nas, glances: "http://192.168.1.12:61208", disk: /mnt/data }
  - { name: pi }

services:
  - { name: Immich, icon: immich, description: Photos and videos, group: Life, url: "http://192.168.1.10:2283" }
  - { name: Mealie, icon: sh-mealie, description: Recipes, group: Life, url: "http://192.168.1.10:9925", monitor: "Mealie (web)" }
  - { name: Uptime Kuma, icon: uptimekuma, description: Monitoring, group: Infra, url: "http://192.168.1.10:3001", monitor: false }
```

- **Services** need `name`, `icon`, `description`, `group` and an `http(s)` `url`. Groups appear in the order they first appear.
- **Icons** pick a set by prefix, as in Dashy. All are drawn in the theme's one colour.

  | `icon:` | Set | Best for |
  | --- | --- | --- |
  | `immich` or `si-immich` | [Simple Icons](https://simpleicons.org) | brand logos |
  | `sh-prowlarr` | [selfh.st icons](https://selfh.st/icons/) | self-hosted apps (recommended: their monochrome versions suit the one-colour look) |
  | `hl-prowlarr` | [Dashboard Icons](https://dashboardicons.com) | self-hosted apps not in selfh.st (full-colour logos can look like plain discs) |
  | `mdi-puzzle` | [Material Design Icons](https://pictogrammers.com/library/mdi/) | generic symbols |

  `sh-` and `hl-` icons are downloaded by the dashboard from jsDelivr the first time they are needed and cached (in `ICON_CACHE_DIR`), so phones and laptops never fetch them from the internet. The dashboard host needs internet access for the first download; an unknown name is logged and shown as a placeholder.
- **Status lights** come from the Kuma monitor with the same name as the service. Use `monitor: "Other name"` if the Kuma monitor is named differently, or `monitor: false` for a link with no light. Names must match exactly.
- **Machines** take `glances`, `disk` (mount point, default `/`), `interface` (default: the busiest), `link_mbit` (default 1000), `monitor` (the Kuma monitor that says whether the machine is reachable; default: its name) `group`, `kind` and `via`. Machines with the same `group` are drawn as one cluster on the map. `kind` (router, switch, ap, server …) is shown when you select a machine. `via` names the machine it connects through: the map links them, and draws that machine as the hub of a cluster with everything behind it. The rest link straight to the network node, labelled by the top-level `network:` (default `HOME-NET`). The map lays out two levels tidily; a third level (router, switch, server) gets correct links but sits in the top machine's cluster.
- Kuma monitors on the status page that no service refers to appear under **UNLISTED**.

Full rules: [openspec/specs/dashboard-config/spec.md](openspec/specs/dashboard-config/spec.md).

## 🩺 Checking the setup

```bash
docker compose exec dashboard npm run check:kuma
```

```text
== Monitor names (services.yaml vs status page)
FAIL  service "Mealie": no monitor named "Meali" on the status page; did you mean "Mealie"?

== Glances  storage  http://192.168.1.12:61208
FAIL  storage: disk "/mnt/data" is not a mount point Glances reports; it reports: /, /mnt/backup
```

It loads `services.yaml`, reads the status page and every machine's Glances, and reports everything the dashboard would get wrong. It only reads, and exits 0 when all is well, 1 otherwise. Run it after setting up, and again after changing Kuma or `services.yaml`.

## 🤖 CI and images

[`.github/workflows/ci.yml`](.github/workflows/ci.yml) runs on every push and pull request:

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

## 🛠️ Development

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
CONFIG_PATH=mock/services.yaml KUMA_URL=http://127.0.0.1:3399 npm run check:kuma
```

Changes are planned with [OpenSpec](https://github.com/Fission-AI/OpenSpec) before they are built: see [AGENTS.md](AGENTS.md). How the app behaves is specified in [openspec/specs/](openspec/specs/).

### Environment

| Variable | Default | |
| --- | --- | --- |
| `KUMA_URL` | `http://localhost:3001` | Uptime Kuma base URL (required in compose) |
| `STATUS_SLUG` | `home` | Status page slug |
| `CONFIG_PATH` | `./services.yaml` (image: `/config/services.yaml`) | Config file |
| `PORT` | `3000` (image: `8088`) | HTTP port |
| `TZ` | `UTC` | Time zone |
| `EVA_TAG` | `latest` | Image tag compose pulls: `latest` (newest release), a version, `edge` (main) or a branch |
| `POLL_HEARTBEAT_MS` | `30000` | How often open pages refresh status |
| `POLL_SYSTEM_MS` | `10000` | How often open pages refresh machine metrics |
| `POLL_PAGE_MS` | `300000` | How often the server re-reads the status page's monitor list |
| `SYSTEM_SAMPLE_MS` | `10000` | CPU history sample interval |
| `ICON_CACHE_DIR` | OS temp dir + `/eva-dashboard-icons` | Where downloaded `sh-`/`hl-` icons are kept; mount a volume here to keep them when the container is re-created |

## 🔒 Security

There is no login, by design: anyone who can reach the page can see every service and machine on it. Keep it on your LAN or behind Tailscale or a VPN, and never expose port 8088 to the internet. Report security problems privately through GitHub's **Security → Report a vulnerability**, not in a public issue.

## 🤝 Contributing

Issues and pull requests are welcome. Behaviour changes go through [OpenSpec](openspec/) first (see [AGENTS.md](AGENTS.md)); `npm run typecheck` and `npm test` must pass.

## 📄 License

[GPL-3.0-or-later](LICENSE). Bundled third-party code and assets keep their own licenses; see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

---

<div align="center">
<sub>UI components from <a href="https://ff.bio">EVA-UI</a> (MIT) · icons from <a href="https://simpleicons.org">Simple Icons</a> (CC0), <a href="https://selfh.st/icons/">selfh.st</a> (CC BY 4.0), <a href="https://dashboardicons.com">Dashboard Icons</a> (Apache-2.0) and <a href="https://pictogrammers.com/library/mdi/">Material Design Icons</a> (Apache-2.0) · GPL-3.0 · LAN and Tailscale only, no login by design</sub>
</div>
