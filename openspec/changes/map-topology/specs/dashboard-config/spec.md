# Spec Delta

## MODIFIED Requirements

### Requirement: Machines
The optional `hosts:` list SHALL describe the machines, any number of them with any names. Each has a required `name`, an optional `glances` http(s) base URL, `disk` mount point (default `/`), `interface` (default: the busiest), `link_mbit` (positive, default 1000), `monitor` (default: the machine name; `false` for none), `group` (a label; hosts with the same label form a cluster; default none), `kind` (free text such as `router` or `server`; default none) and `via` (the name of another host this one connects through; default none). A `via` that names no host, names the host itself, or forms a loop SHALL be an error naming the host.

#### Scenario: Minimal machine
- **WHEN** a host has only `name: server-1`
- **THEN** it is shown on the system map with its status from the Kuma monitor `server-1`, no metrics and no group

#### Scenario: Invalid machine
- **WHEN** a host has `glances: storage.lan:61208` or `link_mbit: 0`
- **THEN** loading fails with an error naming the host

#### Scenario: Grouped machines
- **WHEN** hosts `pve-1` and `pve-2` both have `group: proxmox`
- **THEN** both are in the group `proxmox`

#### Scenario: Bad via
- **WHEN** host `pi` has `via: router` and no host is named `router`, or `a` has `via: b` and `b` has `via: a`
- **THEN** loading fails with an error naming the host

## ADDED Requirements

### Requirement: Network label
The optional top-level `network:` SHALL set the label of the system map's centre node and the hero nameplate, default `HOME-NET`.

#### Scenario: Default
- **WHEN** `network:` is absent
- **THEN** the centre node is labelled HOME-NET
