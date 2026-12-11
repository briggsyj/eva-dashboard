# eva-dashboard

A home-server dashboard for the household: one page of links to every service, with a status light on each, and an at-a-glance view of whether the services and the machines behind them are healthy. It is styled with [EVA-UI](https://ff.bio) components and is meant for the LAN and Tailscale only (no login).

![The dashboard with everything up](docs/screenshot.png)

- **Links**: the services in `services.yaml`, grouped, each with a status light.
- **Status**: read from an [Uptime Kuma](https://github.com/louislam/uptime-kuma) public status page. Nothing in Kuma changes.
- **Machines**: CPU, memory, disk and network from [Glances](https://github.com/nicolargo/glances) on each machine.

## Install on the NUC

You need Docker with Compose, a published Uptime Kuma status page that lists your monitors, and Glances on each machine you want metrics for (see below).

1. Make a folder and fetch the three files:

   ```bash
   mkdir -p ~/eva-dashboard && cd ~/eva-dashboard
   ```

   ```bash
   for f in docker-compose.yml .env.example services.yaml; do curl -fsSLO "https://raw.githubusercontent.com/briggsyj/eva-dashboard/main/$f"; done
   ```

2. Create `.env` and set `KUMA_URL` (Kuma's LAN address), `STATUS_SLUG` (the last part of the status page's URL) and `TZ`:

   ```bash
   cp .env.example .env && nano .env
   ```

3. Edit `services.yaml`: your services, machines and their Glances addresses (see [Writing services.yaml](#writing-servicesyaml)).

4. Start it:

   ```bash
   docker compose up -d
   ```

   The dashboard is at `http://<nuc>:8088/`. It starts again by itself after a reboot.

5. Check the setup (see [Checking the setup](#checking-the-setup)):

   ```bash
   docker compose exec dashboard npm run check:kuma
   ```

If the GitHub package is private, log in once first with a GitHub token that has `read:packages`: `docker login ghcr.io -u <github-user>`. If it is public, no login is needed.

### Updating

```bash
docker compose pull && docker compose up -d
```

`latest` follows the `main` branch. To stay on a release, set `EVA_TAG=1.0.0` (for example) in `.env`.

### Changing services.yaml

Edit it, then:

```bash
docker compose restart
```

No rebuild or pull is needed. If the file has a mistake, the page shows an error and `docker compose logs dashboard` lists every problem.

## Glances

The dashboard reads Glances' REST API (v4) on port 61208. Use each machine's LAN address in `services.yaml`, the NUC's included: inside the container, `127.0.0.1` is the container itself.

On the NUC (or any Linux machine with Docker):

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

On the Synology DS420+: in **Container Manager → Project → Create**, paste the same compose, adding the volume mount so Glances can see the data volume:

```yaml
    volumes:
      - /var/run/docker.sock:/var/run/docker.sock:ro
      - /volume1:/volume1:ro
```

Then in `services.yaml` give the NAS `glances: "http://<nas-ip>:61208"` and `disk: /volume1`. Check it from a browser: `http://<nas-ip>:61208/api/4/quicklook` should return JSON.

## Writing services.yaml

The file in this repository is a commented example. In short:

```yaml
title: HOME // STATUS                 # optional

internet:                             # optional: a Kuma ping monitor drives the latency panel
  monitor: Cloudflare 1.1.1.1
  label: 1.1.1.1
  warn_ms: 100

hosts:                                # optional: the physical machines
  - { name: NUC, glances: "http://192.168.1.10:61208" }
  - { name: NAS, glances: "http://192.168.1.11:61208", disk: /volume1 }

services:
  - { name: Jellyfin, icon: jellyfin, description: Movies and TV, group: Media, url: "http://192.168.1.10:8096" }
  - { name: Sonarr, icon: sonarr, description: TV, group: Media, url: "http://192.168.1.10:8989", monitor: "Sonarr (web)" }
  - { name: Uptime Kuma, icon: uptimekuma, description: Monitoring, group: Infra, url: "http://192.168.1.10:3001", monitor: false }
```

- **Services** need `name`, `icon` (a [Simple Icons](https://simpleicons.org) slug), `description`, `group` and an `http(s)` `url`. Groups appear in the order they first appear.
- **Status lights** come from the Kuma monitor with the same name as the service. Use `monitor: "Other name"` if the Kuma monitor is named differently, or `monitor: false` for a link with no light. Names must match exactly.
- **Machines** take `glances`, `disk` (mount point, default `/`), `interface` (default: the busiest), `link_mbit` (default 1000) and `monitor` (the Kuma monitor that says whether the machine is reachable; default: its name).
- Kuma monitors on the status page that no service refers to are shown under **UNLISTED**.

The full rules are in [openspec/specs/dashboard-config/spec.md](openspec/specs/dashboard-config/spec.md).

## Checking the setup

```bash
docker compose exec dashboard npm run check:kuma
```

It loads `services.yaml`, reads the status page and every machine's Glances, and reports anything the dashboard would get wrong: a wrong slug, a monitor name that is not on the page (with the closest match), a disk that Glances does not report, a Glances that cannot be reached. It only reads. It exits 0 when everything is fine and 1 otherwise. Run it after setting up, and again after changing Kuma or `services.yaml`.

## Development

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

Changes are planned with [OpenSpec](https://github.com/Fission-AI/OpenSpec): see [AGENTS.md](AGENTS.md). How the app behaves is specified in [openspec/specs/](openspec/specs/).

Pushes to `main` and `v*` tags run the checks and publish `ghcr.io/briggsyj/eva-dashboard` (see `.github/workflows/image.yml`).

### Environment

| Variable | Default | |
| --- | --- | --- |
| `KUMA_URL` | `http://localhost:3001` | Uptime Kuma base URL (required in compose) |
| `STATUS_SLUG` | `home` | Status page slug |
| `CONFIG_PATH` | `./services.yaml` (image: `/config/services.yaml`) | Config file |
| `PORT` | `3000` (image: `8088`) | HTTP port |
| `TZ` | `UTC` | Time zone |
| `POLL_HEARTBEAT_MS` | `30000` | How often open pages refresh status |
| `POLL_SYSTEM_MS` | `10000` | How often open pages refresh machine metrics |
| `POLL_PAGE_MS` | `300000` | How often the server re-reads the status page's monitor list |
| `SYSTEM_SAMPLE_MS` | `10000` | CPU history sample interval |
