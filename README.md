<div align="center">

# 総合監視 · EVA-DASHBOARD

**One page for the whole house: every service a tap away, and a glance tells you if anything is down.**

[![CI](https://github.com/briggsyj/eva-dashboard/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/briggsyj/eva-dashboard/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/briggsyj/eva-dashboard)](https://github.com/briggsyj/eva-dashboard/releases/latest)
[![Image](https://img.shields.io/badge/ghcr.io-eva--dashboard-2496ED?logo=docker&logoColor=white)](https://github.com/briggsyj/eva-dashboard/pkgs/container/eva-dashboard)
[![License](https://img.shields.io/badge/license-GPL--3.0-blue)](LICENSE)

<img src="docs/screenshot.png" alt="The dashboard with every service up" width="900">

</div>

---

eva-dashboard is a self-hosted home dashboard with an Evangelion look. It shows quicklinks to the services on your network, takes their status from [Uptime Kuma](https://github.com/louislam/uptime-kuma) or checks their URLs itself, and draws your machines on a live map with metrics from [Glances](https://github.com/nicolargo/glances). Everything is set in one `services.yaml` file, and it runs as a single Docker container.

| | |
| --- | --- |
| 🔗 **Quicklinks** | Every service, grouped, with its icon and a status light. Built for the household, not just the admin. |
| 🚨 **Alerts that mean it** | When something is down, an alert band names it and a timer counts how long it has been down. |
| 📡 **Uptime Kuma, read only** | Status comes from a public Kuma status page, read on the server. Kuma itself is never changed. |
| 🖥️ **Machines** | Any number of machines on a live map, in clusters if you like, with CPU history, RAM, disk and network. |
| ⛰️ **Service terrain** | A 3D map at the foot of the page with one hill per service, as tall as its response time, so slow and down services stand out. Needs no extra setup. |
| 🧊 **3D mode** | A DEFAULT / 3D switch in the header. PRISM turns the page's sections on a prism; GEOFRONT draws your machines and services as a live landscape. Built from the same `services.yaml`, no extra setup. |
| 🛟 **Fails soft** | If Kuma drops out, the page keeps the last good state, dims it and says so. The links keep working. |
| 🩺 **Setup check** | One command tells you what the dashboard would get wrong: wrong slug, misspelt monitor names, missing disks, unreachable Glances. |

```mermaid
flowchart LR
  B["Browser<br/>(any device on your network)"] -->|":8088"| D["eva-dashboard<br/>container"]
  D -->|"public status page"| K["Uptime Kuma"]
  D -->|"REST API :61208"| G["Glances on each machine"]
  Y[("services.yaml")] --> D
```

## Install

You need Docker with Compose. Optionally, an Uptime Kuma **status page** that is published and lists your monitors (without Kuma, use [URL checks](#status-lights)), and [Glances](#glances) on each machine you want metrics for.

1. Make a folder and download the three files into it:

   ```bash
   mkdir -p ~/eva-dashboard/config && cd ~/eva-dashboard
   base=https://raw.githubusercontent.com/briggsyj/eva-dashboard/main
   curl -fsSLO $base/docker-compose.yml
   curl -fsSL $base/services.yaml -o config/services.yaml
   curl -fsSL $base/.env.example -o .env
   ```

2. Edit `.env`:

   | Variable | Required | |
   | --- | --- | --- |
   | `KUMA_URL` | no | Uptime Kuma's address as the dashboard's machine sees it, e.g. `http://192.168.1.20:3001`. Leave it out to run without Kuma |
   | `STATUS_SLUG` | no | The last part of your status page's URL (default `home`) |
   | `TZ` | no | Your time zone, e.g. `Europe/London` (default `UTC`) |
   | `EVA_PORT` | no | Port on the Docker host (default `8088`) |
   | `EVA_TAG` | no | Image tag: `latest` (default, the newest release), a version such as `1.1.0`, or `edge` (the tip of `main`) |

   Refresh intervals and the icon cache can be tuned too; see [all variables](docs/configuration.md#environment-variables).

3. Edit `config/services.yaml` with your services and machines (see [Configure](#configure)). Files it refers to, such as a `favicon.svg`, go in `config/` too.

4. Start it:

   ```bash
   docker compose up -d
   ```

The dashboard is at `http://<your-server>:8088/`. It pulls `ghcr.io/briggsyj/eva-dashboard:latest` and starts again by itself after a reboot.

## Configure

Everything on the page comes from `config/services.yaml`. The file in this repository is a commented example:

```yaml
title: HOME // STATUS                 # optional

internet:                             # optional: drives the latency panel
  check: "https://1.1.1.1"            # or monitor: "Kuma monitor name"
  label: 1.1.1.1
  warn_ms: 200

hosts:                                # optional: any number of machines, any names
  - { name: pve-1, glances: "http://192.168.1.10:61208", group: proxmox }
  - { name: pve-2, glances: "http://192.168.1.11:61208", group: proxmox }
  - { name: storage, kind: nas, glances: "http://192.168.1.12:61208", disk: /mnt/data }
  - { name: pi }                      # status only, no Glances
  - { name: router, kind: router, check: "https://192.168.1.1" }   # status from its login page, no Kuma

services:
  - { name: Immich, icon: immich, description: Photos and videos, group: Life, url: "http://192.168.1.10:2283" }
  - { name: Mealie, icon: sh-mealie, description: Recipes, group: Life, url: "http://192.168.1.10:9925", monitor: "Mealie (web)" }
  - { name: Wiki, icon: mdi-book-open-variant, description: Hosted wiki, group: Infra, url: "https://example.github.io/wiki/", check: url }
  - { name: Uptime Kuma, icon: uptimekuma, description: Monitoring, group: Infra, url: "http://192.168.1.10:3001", monitor: false }
```

Every option is listed in the [configuration reference](docs/configuration.md).

### Services and icons

Each service needs a `name`, `icon`, `description`, `group`, and either a `url` to open or `copy`: text the tile copies to the clipboard instead, such as a game server's address (`copy: "192.168.1.50:16261"`). `icon` picks an icon set by its prefix:

| `icon:` | Set | Best for |
| --- | --- | --- |
| `immich` or `si-immich` | [Simple Icons](https://simpleicons.org) | brand logos |
| `sh-prowlarr` | [selfh.st icons](https://selfh.st/icons/) | self-hosted apps (recommended) |
| `hl-prowlarr` | [Dashboard Icons](https://dashboardicons.com) | self-hosted apps not in selfh.st |
| `mdi-puzzle` | [Material Design Icons](https://pictogrammers.com/library/mdi/) | generic symbols |

`sh-` and `hl-` icons are downloaded once by the server and cached, so the machine running the dashboard needs internet access the first time.

### Status lights

Each service, machine and the internet panel gets its status from one of two places:

- **Uptime Kuma.** The dashboard reads the published status page whose slug is `STATUS_SLUG` (its URL is `KUMA_URL/status/<slug>`), so put every monitor you want to see on that page. It only reads; Kuma is never changed. A status light comes from the Kuma monitor with the same name. Use `monitor: "Other name"` when the names differ, or `monitor: false` for a link without a light. Monitors that no service refers to appear under **UNLISTED**.
- **URL checks.** With `check:`, the dashboard requests a URL itself every minute instead of asking Kuma. Any answer below HTTP 500 counts as up, so a login page is up; one failure shows PENDING and two in a row DOWN. On a service, `check: url` checks its own `url`; anywhere, `check: "https://…"` checks that address. Good for things Kuma doesn't watch, such as a hosted static site or the router (certificates are not verified, so a self-signed router page works). History is kept in memory and starts afresh when the container restarts.

### Glances

Run Glances' web server (port 61208, Glances 5 or 4, detected by itself) on each machine you want metrics for, and put that machine's LAN address in its `glances:` field, even for the machine running the dashboard (inside the container, `127.0.0.1` is the container). On a Linux machine with Docker:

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

To report a data disk, mount it into the Glances container and set `disk:` to that path. There's a [note for NAS systems](docs/configuration.md#glances-on-a-nas). Machines without Glances still appear on the map with their Kuma or URL-check status.

If Glances runs with a password (`--password`), put the password in `.env` and name that variable in the machine's `glances_password_env:` (see [Glances login](docs/configuration.md#glances-login)). The password never goes in `services.yaml`.

### Internal services

Hide tools the household does not need until you log in: add `internal: true` to a service (or `internal_groups: [Infra]` at the top; `Unlisted` hides the UNLISTED group), set `ADMIN_PASSWORD` in `.env`, and use the padlock in the top bar. Details in [Internal services](docs/configuration.md#internal-services).

### Host groups and topology

Machines with the same `group` are drawn as one cluster, which suits a Proxmox or Kubernetes cluster. For more structure, `via: switch` links a machine to the device it connects through and draws that device as the hub; `via: [router, vpn]` links it to several, and the first decides its cluster; and `kind` (`router`, `switch`, `server`, `nas` …) labels a machine. The map's centre is labelled by the top-level `network:` (default `HOME-NET`).

## Use

Open `http://<your-server>:8088/` on any device on your network. It is meant to be left open: status and metrics refresh by themselves.

**Status** follows Kuma and the URL checks. A banner shows the worst state across all monitors: ALERT (a monitor is down), PENDING (Kuma is retrying one), STANDBY (one is in Kuma maintenance, or has sent no heartbeat for 10 minutes, which is how a paused monitor looks), or ALL NOMINAL. Pause a monitor or schedule maintenance in Kuma for expected outages; they show as STANDBY and the page stays calm.

**3D mode**: use the DEFAULT / 3D switch in the header, then PRISM or GEOFRONT. The browser remembers the choice. Each scene has its own address (`/3d/prism`, `/3d/geofront`), and `?page=` names the face or place (e.g. `/3d/prism?page=media`, `/3d/geofront?page=downloads`), for bookmarks or a wall screen; and `view:` in `services.yaml` sets what new browsers open (see the [configuration reference](docs/configuration.md#top-level)). It needs a browser with WebGL; without it the switch is hidden. Add `?render=hic` to try the experimental HTML-in-Canvas drawing (Chrome with the feature turned on).

**After editing `config/services.yaml`**, just save it. The dashboard picks up the change within seconds and open pages follow at their next refresh. A file with mistakes is not used: the page keeps the last good config and shows a notice listing the problems (see [Live reload](docs/configuration.md#live-reload)).

**To check the setup** after installing, or after changing Kuma or `services.yaml`. It reports wrong slugs, misspelt monitor names, failing URL checks, missing disks and unreachable Glances:

```bash
docker compose exec dashboard npm run check
```

**To update** to the newest release:

```bash
docker compose pull && docker compose up -d
```

To stay on one release, set `EVA_TAG=1.1.0` (for example) in `.env`.

**Coming from a version before 1.6?** Older compose files mount `services.yaml` (and `favicon.svg`) as single files. They still work, but live reload can miss edits to a single-file mount. To move to the folder layout, put those files in `config/`, replace the file mounts with `- ./config:/config:ro`, and run `docker compose up -d`.

## Security

There is no login for the page itself, by design. Anyone who can reach it can see every machine, and every service you have not marked [internal](docs/configuration.md#internal-services) (shown only after the optional admin login, which tidies the page and is not a security boundary). Keep it on your home network or behind a VPN such as Tailscale, and never expose port 8088 to the internet. To report a vulnerability, see [SECURITY.md](SECURITY.md).

## Contributing

Issues and pull requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md), and [docs/development.md](docs/development.md) to run it locally against a mock Kuma and Glances.

## License

[GPL-3.0-or-later](LICENSE). Third-party code and assets keep their own licenses; see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

## Credits

Built on **[Evangelion UI](https://www.ff.bio/ui/evangelion)** by Soham Waychal, the React component library for alarms, telemetry and control rooms that gives this dashboard its look (MIT). Icons come from [Simple Icons](https://simpleicons.org), [selfh.st](https://selfh.st/icons/), [Dashboard Icons](https://dashboardicons.com) and [Material Design Icons](https://pictogrammers.com/library/mdi/).
