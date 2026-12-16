# Spec Delta

## REMOVED Requirements

### Requirement: Machine map
**Reason**: Its scenario named the owner's own machines; replaced by "Machine map and clusters", which adds groups.
**Migration**: None; behaviour for ungrouped machines is unchanged.

## ADDED Requirements

### Requirement: Machine map and clusters
The page SHALL show a map with the home network and one node per machine, each coloured by its Kuma monitor's state and showing CPU percent when known, with a verdict of ALL REACHABLE or the names of lost machines. Machines with a `group` SHALL be drawn together as a cluster labelled with the group, linked to the home network through the group's first machine; machines without a group SHALL link to the home network directly.

#### Scenario: Machine lost
- **WHEN** the monitor of the machine `storage` is down
- **THEN** the `storage` node shows failed and the map verdict reads STORAGE LOST

#### Scenario: Cluster
- **WHEN** `pve-1`, `pve-2` and `pve-3` have `group: proxmox` and `storage` has none
- **THEN** the map shows a frame labelled PROXMOX holding the three, HOME-NET links to `pve-1` and to `storage`, and `pve-1` links to `pve-2` and `pve-3`
