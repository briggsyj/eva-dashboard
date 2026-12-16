## MODIFIED Requirements

### Requirement: Service monitor matching
Each service SHALL be linked to a Kuma monitor by name, or to a URL check. By default the monitor name is the service name; `monitor: "<name>"` names a different Kuma monitor; `monitor: false` means the service is not monitored; `check: url` checks the service's own `url`, and `check: "<url>"` checks another absolute http(s) URL, instead of Kuma. A service SHALL NOT set both `monitor` and `check`.

#### Scenario: Default monitor
- **WHEN** a service named `Mealie` has no `monitor` key
- **THEN** its status comes from the Kuma monitor named `Mealie`

#### Scenario: Explicit monitor
- **WHEN** a service has `monitor: "Actual Budget (web)"`
- **THEN** its status comes from the Kuma monitor named `Actual Budget (web)`

#### Scenario: Not monitored
- **WHEN** a service has `monitor: false`
- **THEN** it is shown as a link with no status

#### Scenario: Check own URL
- **WHEN** a service has `url: "https://example.github.io/app/"` and `check: url`
- **THEN** its status comes from checking `https://example.github.io/app/`, not from Kuma

#### Scenario: Check on a copy tile
- **WHEN** a copy tile has `check: url`
- **THEN** loading fails with an error saying a copy tile needs a check URL

#### Scenario: Both monitor and check
- **WHEN** a service has `monitor: Foo` and `check: url`
- **THEN** loading fails with an error saying to set monitor or check, not both

### Requirement: Machines
The optional `hosts:` list SHALL describe the machines, any number of them with any names. Each has a required `name`, an optional `glances` http(s) base URL, `disk` mount point (default `/`), `interface` (default: the busiest), `link_mbit` (positive, default 1000), `monitor` (default: the machine name; `false` for none), `check` (an absolute http(s) URL checked instead of a Kuma monitor; not with `monitor`) and `group` (a label; hosts with the same label form a cluster; default none).

#### Scenario: Minimal machine
- **WHEN** a host has only `name: server-1`
- **THEN** it is shown on the system map with its status from the Kuma monitor `server-1`, no metrics and no group

#### Scenario: Invalid machine
- **WHEN** a host has `glances: storage.lan:61208`, `link_mbit: 0` or `check: router.lan`
- **THEN** loading fails with an error naming the host

#### Scenario: Router checked by URL
- **WHEN** a host has `check: "https://192.168.1.1:8443"`
- **THEN** its map status comes from checking that URL

#### Scenario: Grouped machines
- **WHEN** hosts `pve-1` and `pve-2` both have `group: proxmox`
- **THEN** both are in the group `proxmox`

### Requirement: Internet monitor
The optional `internet:` block SHALL have exactly one of a Kuma `monitor` or a `check` URL, plus a `label` (default `INTERNET`) and `warn_ms` (positive, default 100), the latency above which the connection reads as slow.

#### Scenario: Defaults
- **WHEN** the block is `internet: { monitor: "Cloudflare 1.1.1.1" }`
- **THEN** the label is `INTERNET` and the slow threshold is 100 ms

#### Scenario: Checked by URL
- **WHEN** the block is `internet: { check: "https://1.1.1.1", label: 1.1.1.1 }`
- **THEN** the internet panel shows the response time of that URL check

#### Scenario: Missing monitor
- **WHEN** the `internet:` block has neither `monitor` nor `check`
- **THEN** loading fails with an error asking for a Kuma monitor name or a check URL
