# Spec Delta

## MODIFIED Requirements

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
