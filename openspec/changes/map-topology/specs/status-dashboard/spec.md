# Spec Delta

## ADDED Requirements

### Requirement: Machine connections
On the machine map, a machine with `via` SHALL link to that machine instead of the home network. A machine that others reach through `via` SHALL be the hub of a cluster holding everything reached through it, labelled with its `group` or else its name. The home network node SHALL be labelled from `network`, and a selected machine SHALL show its `kind`.

#### Scenario: Via
- **WHEN** `network: GATEWAY`, `switch` has no `via`, and `pve-1` and `pve-2` have `via: switch`
- **THEN** the map shows a frame labelled SWITCH holding the three, GATEWAY links to `switch`, and `switch` links to `pve-1` and `pve-2`
