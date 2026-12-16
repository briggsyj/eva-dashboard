# Spec Delta

## ADDED Requirements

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
