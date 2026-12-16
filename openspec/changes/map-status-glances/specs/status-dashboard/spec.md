# Spec Delta

## ADDED Requirements

### Requirement: Machine state without a Kuma monitor
A machine whose Kuma monitor is not on the status page (or that has `monitor: false`) SHALL take its map state from Glances when it has a `glances` address: up while Glances answers, down when it does not. A machine with neither SHALL be shown as unknown.

#### Scenario: Glances only
- **WHEN** `server-1` has a `glances` address that answers and no Kuma monitor named `server-1`
- **THEN** its map node shows up

#### Scenario: Glances unreachable
- **WHEN** `server-1` has no Kuma monitor and its Glances does not answer
- **THEN** its map node shows down and the map verdict reads SERVER-1 LOST
