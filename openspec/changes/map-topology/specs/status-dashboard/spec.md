# Spec Delta

## MODIFIED Requirements

### Requirement: Machine map and clusters
The page SHALL show a map with the home network, labelled from `network`, and one node per machine, each coloured by its Kuma monitor's state, showing CPU percent when known and its `kind` when selected, with a verdict of ALL REACHABLE or the names of lost machines. A machine with `via` SHALL link to that machine; a machine that others reach through `via` SHALL be drawn as the hub of a cluster holding everything reached through it, labelled with its `group` or else its name. Other machines with a `group` SHALL be drawn together as a cluster labelled with the group, linked to the home network through the group's hub (its first machine unless a machine there is a `via` hub); machines with neither SHALL link to the home network directly.

#### Scenario: Machine lost
- **WHEN** the monitor of the machine `storage` is down
- **THEN** the `storage` node shows failed and the map verdict reads STORAGE LOST

#### Scenario: Cluster
- **WHEN** `pve-1`, `pve-2` and `pve-3` have `group: proxmox` and `storage` has none
- **THEN** the map shows a frame labelled PROXMOX holding the three, HOME-NET links to `pve-1` and to `storage`, and `pve-1` links to `pve-2` and `pve-3`

#### Scenario: Via
- **WHEN** `network: GATEWAY`, `switch` has no `via`, and `pve-1` and `pve-2` have `via: switch`
- **THEN** the map shows a frame labelled SWITCH holding the three, GATEWAY links to `switch`, and `switch` links to `pve-1` and `pve-2`
