# Configuration reference

The [README](../README.md#configure) covers what most setups need. This page has every option. The exact rules are in [openspec/specs/dashboard-config/spec.md](../openspec/specs/dashboard-config/spec.md).

## Environment variables

Set these in `.env` next to `docker-compose.yml`. All are optional; compose passes every variable in `.env` to the app.

| Variable | Default | |
| --- | --- | --- |
| `KUMA_URL` | none | Uptime Kuma base URL. Unset: no Kuma, status comes from URL checks only |
| `STATUS_SLUG` | `home` | Status page slug |
| `CONFIG_PATH` | `./services.yaml` (image: `/config/services.yaml`) | Config file |
| `EVA_PORT` | `8088` | Port on the Docker host (compose only) |
| `PORT` | `3000` (image: `8088`) | HTTP port |
| `TZ` | `UTC` | Time zone |
| `EVA_TAG` | `latest` | Image tag compose pulls: `latest` (newest release), a version, `edge` (main) or a branch |
| `POLL_HEARTBEAT_MS` | `30000` | How often open pages refresh status |
| `POLL_SYSTEM_MS` | `10000` | How often open pages refresh machine metrics |
| `POLL_PAGE_MS` | `300000` | How often the server re-reads the status page's monitor list |
| `CHECK_INTERVAL_MS` | `60000` | How often the server runs the URL checks |
| `CONFIG_WATCH_MS` | `2000` | How often the server looks for changes to `services.yaml` and the favicon file |
| `SYSTEM_SAMPLE_MS` | `10000` | CPU history sample interval |
| `ADMIN_PASSWORD` | none | Turns on the admin login for [internal services](#internal-services). Unset: no login, everything is shown |
| `ADMIN_USER` | `admin` | The admin's user name |
| `ICON_CACHE_DIR` | OS temp dir + `/eva-dashboard-icons` | Where downloaded `sh-`/`hl-` icons are kept; mount a volume here to keep them when the container is re-created |

## services.yaml

Edits apply live, with no restart: see [Live reload](#live-reload). If the file has a mistake, the page says so and `docker compose logs dashboard` lists every problem at once.

### Top level

| Key | Required | |
| --- | --- | --- |
| `title` | no | Page title, e.g. `HOME // STATUS` |
| `internet` | no | `monitor` (a Kuma ping monitor on the status page) or `check` (a URL, e.g. `https://1.1.1.1`), plus `label` and `warn_ms`; drives the latency panel. An HTTPS check takes longer than a ping, so allow about 200 ms |
| `site` | no | Name on the hero nameplate (default: the `title`) |
| `favicon` | no | Browser-tab and phone home-screen icon (default: an orange hexagon). Either an image file (`.svg`, `.png`, `.jpg` or `.ico`) next to `services.yaml`, e.g. `favicon: favicon.svg`, mounted into the container (see below), or an `http(s)://` or `data:image/…` URL. An SVG is turned into a PNG for the home screen |
| `network` | no | Label of the map's centre node (default `HOME-NET`) |
| `view` | no | What `/` opens for a browser that has not picked a view yet: `default` (the normal page, the default), `prism` or `geofront` (the 3D scenes; `3d` means `prism`). Handy for a wall screen. A browser that picks a view with the header switch keeps its own choice |
| `internal_groups` | no | Group names whose services are [internal](#internal-services), e.g. `[Infra]` |
| `hosts` | no | Machines shown on the map, see below |
| `services` | yes | Quicklinks, see below |

To use an icon file, put it in the `config/` folder next to `services.yaml`; compose mounts the whole folder at `/config`.

### services

| Key | Required | |
| --- | --- | --- |
| `name` | yes | Shown on the tile; also the default Kuma monitor name |
| `icon` | yes | See [Icons](#icons) |
| `description` | yes | One short line |
| `group` | yes | Tiles are grouped by this, in the order groups first appear |
| `url` | yes | `http://` or `https://` |
| `monitor` | no | The Kuma monitor's name if it differs from `name`, or `false` for a link with no status light. Names must match exactly |
| `internal` | no | `true` shows the tile only to the logged-in admin, see [Internal services](#internal-services) |
| `check` | no | Check a URL instead of Kuma: `url` for the tile's own `url`, or an `http(s)://` address. Not with `monitor`. See [URL checks](#url-checks) |

Kuma monitors on the status page that no service refers to appear under **UNLISTED**.

### hosts

| Key | Default | |
| --- | --- | --- |
| `name` | (required) | Any name |
| `glances` | none | Glances REST address, e.g. `http://192.168.1.10:61208`. Without it the machine shows only its Kuma status |
| `glances_password_env` | none | Name of the environment variable (in `.env`) that holds the Glances password, when Glances runs with `--password`. See [Glances login](#glances-login) |
| `glances_user` | `glances` | Glances user name, with `glances_password_env` |
| `monitor` | the name | Kuma monitor that says whether the machine is reachable |
| `check` | none | An `http(s)://` address to check instead of Kuma, e.g. the router's login page. Not with `monitor` |
| `disk` | `/` | Mount point to report |
| `interface` | the busiest | Network interface to report |
| `link_mbit` | `1000` | Link speed, for the network gauge |
| `group` | none | Machines with the same group are drawn as one cluster |
| `kind` | none | `router`, `switch`, `ap`, `server`, `nas` … shown when you select the machine |
| `via` | none | The machine this one connects through. The map links them and draws that machine as the hub of a cluster |

Machines without `group` or `via` link straight to the network node. The map lays out two levels tidily; a third level (router, switch, server) gets correct links but sits in the top machine's cluster.

Use each machine's LAN address for `glances`, including the machine that runs the dashboard: inside the container, `127.0.0.1` is the container itself.

### Icons

`icon:` picks a set by prefix. All icons are drawn in the theme's one colour.

| `icon:` | Set | Best for |
| --- | --- | --- |
| `immich` or `si-immich` | [Simple Icons](https://simpleicons.org) | brand logos |
| `sh-prowlarr` | [selfh.st icons](https://selfh.st/icons/) | self-hosted apps (recommended: their monochrome versions suit the one-colour look) |
| `hl-prowlarr` | [Dashboard Icons](https://dashboardicons.com) | self-hosted apps not in selfh.st (full-colour logos can look like plain discs) |
| `mdi-puzzle` | [Material Design Icons](https://pictogrammers.com/library/mdi/) | generic symbols |

`sh-` and `hl-` icons are downloaded by the dashboard from jsDelivr the first time they are needed and cached in `ICON_CACHE_DIR`, so phones and laptops never fetch them from the internet. The machine running the dashboard needs internet access for that first download. An unknown name is logged and shown as a placeholder.

## Internal services

Tools the household has no use for (Proxmox, Grafana, Portainer …) can be hidden unless you log in. Flag one with `internal: true`, or a whole group with `internal_groups:`:

```yaml
internal_groups: [Infra]
services:
  - { name: Pi-hole, icon: pihole, description: Ad blocking, group: Home, url: "http://home.lan:8053", internal: true }
```

Then put the admin's password in `.env` (the user name is `admin` unless you set `ADMIN_USER`) and restart the container:

```
ADMIN_PASSWORD=choose-something
# ADMIN_USER=john
```

`internal_groups: [Unlisted]` does the same for the **UNLISTED** group, the Kuma monitors on the status page that no service, machine or internet panel uses:

```yaml
internal_groups: [Infra, Unlisted]
```

A padlock appears in the top bar. Click it, log in, and the internal tiles show, with an INTERNAL tag on groups that are entirely internal; the bar then reads ADMIN | LOG OUT. The browser stays logged in for 30 days. Changing the password logs every browser out. After 8 wrong tries within a minute, logins wait a minute.

For everyone else the server leaves internal tiles out of the page, `/api/status` and the 3D scenes, along with their status, so the counts and the all-nominal banner cover only what they see. Machines on the map are not hidden. Without `ADMIN_PASSWORD` there is no login and everything is shown; `npm run check` warns about that.

This tidies the page; it is not security. The password travels unencrypted over plain HTTP, so don't reuse one that matters.

## URL checks

`check:` makes the dashboard's server request a URL itself, instead of reading a Kuma monitor. It works on services (`check: url` for the tile's own address, or `check: "https://…"`), machines and the `internet:` block.

- Every `CHECK_INTERVAL_MS` (default one minute) the server sends a GET, with an 8 second timeout, and does not follow redirects.
- Any HTTP answer below 500 is **up**: a login page (401, 403) or a redirect counts. A 5xx answer, a timeout or no connection is a failure.
- One failure shows **PENDING**, two in a row **DOWN**, as Kuma does with retries.
- TLS certificates are not checked, so routers with self-signed certificates work. Only the status code is read.
- The last 100 results are kept in memory for the ping, uptime and history bars; they start afresh when the container restarts.

```yaml
internet: { check: "https://1.1.1.1", label: 1.1.1.1, warn_ms: 200 }
hosts:
  - { name: router, kind: router, check: "https://192.168.1.1:8443" }
services:
  - { name: Wiki, icon: mdi-book-open-variant, description: Hosted wiki, group: Infra, url: "https://example.github.io/wiki/", check: url }
```

## Live reload

The dashboard watches `services.yaml`, and the `favicon:` file if it names one, like Caddy with `--watch`. Save the file and the server loads it within a few seconds; open tabs update by themselves at their next status poll (every 30 s by default, `POLL_HEARTBEAT_MS`).

- A new file is checked before it is used. If it has mistakes, the dashboard keeps running the last good config, logs every problem, and shows a "services.yaml has errors" notice until you fix the file.
- If the file is broken when the container starts, the page shows the error and tries again every 30 s; fixing the file brings it up, no restart needed.
- Changes to machines restart the Glances sampling, and a new favicon is picked up by the tab without clearing the browser cache.
- The check runs every 2 s (`CONFIG_WATCH_MS` sets another interval in milliseconds).

Mount the folder that holds `services.yaml`, not the file on its own. Many editors (vim, VS Code, most GUI editors) save by writing a new file and renaming it over the old one, and a single-file bind mount keeps showing the container the old file until a restart. A folder mount such as `./config:/config:ro` sees every save.

## Glances login

When Glances runs with `--password`, it answers HTTP 401 without a login and the dashboard reports that machine with no metrics and the error. To log in (HTTP Basic, Glances 4 and 5):

1. Put the password in `.env`, next to `docker-compose.yml`, under any variable name:

   ```bash
   GLANCES_PASSWORD_SERVER1=the-glances-password
   ```

2. Name that variable on the machine in `services.yaml` (add `glances_user:` if the user is not `glances`):

   ```yaml
   - { name: server-1, glances: "http://192.168.1.10:61208", glances_password_env: GLANCES_PASSWORD_SERVER1 }
   ```

3. `docker compose up -d` to load the new `.env`, then `docker compose exec dashboard npm run check` should say `Glances REST API v5, logged in`.

If the variable is not set, the dashboard does not start and says which variable is missing. The password never reaches the browser. Over plain `http://` it crosses your LAN readable, as Glances' own web UI does.

## Glances on a NAS

Most NAS systems (Synology, QNAP, TrueNAS, Unraid) can run the Glances compose from the README in their container app. Glances only sees the disks mounted into its container, so add the data volume you want reported, read-only, at the same path:

```yaml
    volumes:
      - /var/run/docker.sock:/var/run/docker.sock:ro
      - /path/to/data:/path/to/data:ro    # e.g. /volume1 on Synology, /mnt/tank on TrueNAS
```

Then set that machine's `disk:` to the same path in `services.yaml`. In a browser, `http://<machine-ip>:61208/api/5/quicklook` (Glances 5) or `/api/4/quicklook` (Glances 4) should return JSON.

## The setup check

`docker compose exec dashboard npm run check` (or its old name `check:kuma`) loads `services.yaml`, reads the status page, runs each URL check once, reads every machine's Glances, and reports everything the dashboard would get wrong. It only reads, and exits 0 when all is well, 1 otherwise.

```text
== Monitor names (services.yaml vs status page)
FAIL  service "Mealie": no monitor named "Meali" on the status page; did you mean "Mealie"?

== Glances  storage  http://192.168.1.12:61208
FAIL  storage: disk "/mnt/data" is not a mount point Glances reports; it reports: /, /mnt/backup
```
