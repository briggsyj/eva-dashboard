# Spec Delta

## MODIFIED Requirements

### Requirement: Machine connections
On the machine map, a machine with `via` SHALL link to each machine it names instead of the home network; the first named decides its cluster. A machine that others reach through their first `via` SHALL be the hub of a cluster holding everything reached through it, labelled with its `group` or else its name. The home network node SHALL be labelled from `network`, and a selected machine SHALL show its `kind`.

#### Scenario: Via
- **WHEN** `network: GATEWAY`, `switch` has no `via`, and `pve-1` and `pve-2` have `via: switch`
- **THEN** the map shows a frame labelled SWITCH holding the three, GATEWAY links to `switch`, and `switch` links to `pve-1` and `pve-2`

#### Scenario: Two devices
- **WHEN** `router` and `vpn` have no `via`, and `nas` has `via: [router, vpn]`
- **THEN** the map links `router` to `nas` and `vpn` to `nas`, `nas` is in the ROUTER cluster, and `router` and `vpn` each link to the home network but not to each other
