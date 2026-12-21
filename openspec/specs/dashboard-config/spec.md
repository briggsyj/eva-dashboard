# dashboard-config Specification

## Purpose

Defines how the dashboard is configured: the services, machines and internet monitor it shows come from one YAML file that the owner edits by hand.

## Requirements

### Requirement: Config file location and lifetime
The app SHALL read its configuration from the file named by `CONFIG_PATH`, defaulting to `./services.yaml`, once per process. Edits take effect only after a restart.

#### Scenario: Default path
- **WHEN** `CONFIG_PATH` is not set
- **THEN** the app reads `./services.yaml`

#### Scenario: Edit without restart
- **GIVEN** the app is running
- **WHEN** the owner edits the config file
- **THEN** the page keeps showing the configuration that was read at start-up

#### Scenario: Unreadable file
- **WHEN** the config file does not exist or cannot be read
- **THEN** the app fails with an error naming the path and the reason

### Requirement: Services list is required
The config file SHALL contain a top-level `services:` list; otherwise loading fails.

#### Scenario: No services list
- **WHEN** the file has no `services:` key, or it is not a list
- **THEN** loading fails with "services.yaml must contain a top-level `services:` list"

### Requirement: Service fields
Each service SHALL have a non-empty `name`, `icon`, `description`, `group` and `url`. The `url` SHALL be an absolute http or https URL. Service names SHALL be unique, ignoring case, among services that pass the other checks.

#### Scenario: Missing fields
- **WHEN** a service lacks `icon` and `url`
- **THEN** loading fails with an error naming the service's position, its name if given, and the missing fields

#### Scenario: Invalid URL
- **WHEN** a service's `url` is `home.lan` or `ftp://home.lan`
- **THEN** loading fails with an error saying the url must be an absolute http(s) URL

#### Scenario: Duplicate name
- **WHEN** two otherwise valid services are named `Mealie` and `mealie`
- **THEN** loading fails with a duplicate service name error for the second one

#### Scenario: Duplicate of an invalid service
- **WHEN** a service named `Mealie` has a bad URL and a later service is also named `mealie`
- **THEN** only the bad URL is reported; the later service is not reported as a duplicate

### Requirement: All problems reported together
When the file has problems, the app SHALL report every problem it found in one error, with a count, rather than stopping at the first.

#### Scenario: Several problems
- **WHEN** one service has a bad URL and another is missing its group
- **THEN** the error says "services.yaml has 2 problems" and lists both

### Requirement: Groups
A service's `group` SHALL be shown in upper case. Groups SHALL be ordered by their first appearance in the file.

#### Scenario: Group order and case
- **WHEN** services appear with groups `Life`, `Home`, `life`, `Infra`
- **THEN** the groups are `LIFE`, `HOME`, `INFRA` in that order

### Requirement: Service icons
A service's `icon` SHALL name an icon in one of four sets, chosen by a prefix and matched without regard to case: no prefix or `si-` for Simple Icons, `mdi-` for Material Design Icons, `hl-` for Dashboard Icons and `sh-` for selfh.st icons. An unknown icon SHALL produce a warning in the log and a placeholder icon, not a failure.

#### Scenario: Known slug
- **WHEN** a service has `icon: Frigate`
- **THEN** the service is shown with the SimpleIcons Frigate icon

#### Scenario: Unknown slug
- **WHEN** a service has `icon: not-a-brand`
- **THEN** the log warns that the slug is not a SimpleIcons slug and the service is shown with a plain placeholder icon

#### Scenario: Material Design icon
- **WHEN** a service has `icon: mdi-puzzle`
- **THEN** the service is shown with the Material Design puzzle icon

### Requirement: Service monitor matching
Each service SHALL be linked to a Kuma monitor by name. By default the monitor name is the service name; `monitor: "<name>"` names a different Kuma monitor; `monitor: false` means the service is not monitored.

#### Scenario: Default monitor
- **WHEN** a service named `Mealie` has no `monitor` key
- **THEN** its status comes from the Kuma monitor named `Mealie`

#### Scenario: Explicit monitor
- **WHEN** a service has `monitor: "Actual Budget (web)"`
- **THEN** its status comes from the Kuma monitor named `Actual Budget (web)`

#### Scenario: Not monitored
- **WHEN** a service has `monitor: false`
- **THEN** it is shown as a link with no status

### Requirement: Machines
The optional `hosts:` list SHALL describe the machines, any number of them with any names. Each has a required `name`, an optional `glances` http(s) base URL, `disk` mount point (default `/`), `interface` (default: the busiest), `link_mbit` (positive, default 1000), `monitor` (default: the machine name; `false` for none) and `group` (a label; hosts with the same label form a cluster; default none).

#### Scenario: Minimal machine
- **WHEN** a host has only `name: server-1`
- **THEN** it is shown on the system map with its status from the Kuma monitor `server-1`, no metrics and no group

#### Scenario: Invalid machine
- **WHEN** a host has `glances: storage.lan:61208` or `link_mbit: 0`
- **THEN** loading fails with an error naming the host

#### Scenario: Grouped machines
- **WHEN** hosts `pve-1` and `pve-2` both have `group: proxmox`
- **THEN** both are in the group `proxmox`

### Requirement: Internet monitor
The optional `internet:` block SHALL name a Kuma `monitor` (required), a `label` (default `INTERNET`) and `warn_ms` (positive, default 100), the latency above which the connection reads as slow.

#### Scenario: Defaults
- **WHEN** the block is `internet: { monitor: "Cloudflare 1.1.1.1" }`
- **THEN** the label is `INTERNET` and the slow threshold is 100 ms

#### Scenario: Missing monitor
- **WHEN** the `internet:` block has no `monitor`
- **THEN** loading fails with an error asking for the Kuma monitor name

### Requirement: Dashboard title
The optional `title` SHALL set the page title, defaulting to `HOME // STATUS`.

#### Scenario: No title
- **WHEN** the file has no `title`
- **THEN** the page and browser tab are titled `HOME // STATUS`

### Requirement: Fetched icon sets
Dashboard Icons and selfh.st icons SHALL be fetched by the server, preferring the monochrome `-light` variant and SVG over PNG, cached, and served to the browser from the dashboard's own origin. Only icons named in the config SHALL be served.

#### Scenario: Dashboard Icons icon
- **WHEN** a service has `icon: hl-prowlarr`
- **THEN** the browser loads the icon from `/icons/hl/prowlarr` on the dashboard, and the server fetched it from the Dashboard Icons set

#### Scenario: Remote icon unavailable
- **WHEN** a service has `icon: sh-not-an-app`, or the server cannot reach the icon source
- **THEN** the log warns that the icon could not be fetched and the service is shown with the placeholder icon

#### Scenario: Only configured icons are served
- **WHEN** the browser asks for `/icons/hl/<name>` for a name no service uses
- **THEN** the server answers 404 without fetching anything

### Requirement: One-colour icons
Every service icon SHALL be drawn in one colour that follows the tile's state, whichever set it comes from.

#### Scenario: Service down
- **WHEN** a service with `icon: sh-seerr` is down
- **THEN** its icon is drawn in the alert colour like the rest of the tile

### Requirement: Glances login settings
A host MAY set `glances_password_env`, the name of an environment variable holding its Glances password, and `glances_user` (default `glances`). The password SHALL be read from the environment, never from `services.yaml`, and SHALL NOT be sent to the browser. A named variable that is unset or empty SHALL be a config error naming the host and the variable.

#### Scenario: Password from the environment
- **WHEN** a host has `glances_password_env: GLANCES_PASSWORD_SERVER1` and `.env` sets it
- **THEN** the server logs in to that host's Glances as `glances` with that password

#### Scenario: Variable not set
- **WHEN** a host names `GLANCES_PASSWORD_SERVER1` and the environment does not set it
- **THEN** loading fails with an error naming the host and `GLANCES_PASSWORD_SERVER1`

### Requirement: Machine kind and via
Each host MAY have a `kind` (free text such as `router` or `server`; default none) and a `via` (the name of another host it connects through; default none). A `via` that names no host, names the host itself, or forms a loop SHALL be an error naming the host.

#### Scenario: Via read
- **WHEN** host `router` has `kind: router` and host `pi` has `via: router`
- **THEN** `router` has kind `router` and `pi` connects via `router`

#### Scenario: Bad via
- **WHEN** host `pi` has `via: router` and no host is named `router`, or `a` has `via: b` and `b` has `via: a`
- **THEN** loading fails with an error naming the host

### Requirement: Network label
The optional top-level `network:` SHALL set the label of the system map's centre node and the hero nameplate, default `HOME-NET`.

#### Scenario: Default
- **WHEN** `network:` is absent
- **THEN** the centre node is labelled HOME-NET

### Requirement: Internal services
A service with `internal: true`, or in a group named in the top-level `internal_groups:` (case-insensitive), SHALL be internal. An `internal_groups` entry of `Unlisted` SHALL also make the UNLISTED fallback group internal. An `internal_groups` entry that matches no group, other than `Unlisted`, SHALL log a warning.

#### Scenario: Group flagged
- **WHEN** `internal_groups: [Infra]`
- **THEN** every service in group INFRA is internal

#### Scenario: Single service
- **WHEN** a service has `internal: true`
- **THEN** it is internal and the rest of its group is not

#### Scenario: Unlisted flagged
- **WHEN** `internal_groups: [Unlisted]` and no service is in a group of that name
- **THEN** the UNLISTED fallback group is internal and no warning is logged
