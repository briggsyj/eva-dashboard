# Spec Delta

## MODIFIED Requirements

### Requirement: Machine kind and via
Each host MAY have a `kind` (free text such as `router` or `server`; default none) and a `via` (the name of another host it connects through, or a list of such names; default none). A `via` entry that names no host, names the host itself or repeats, or a chain of `via` links that loops, SHALL be an error naming the host.

#### Scenario: Via read
- **WHEN** host `router` has `kind: router` and host `pi` has `via: router`
- **THEN** `router` has kind `router` and `pi` connects via `router`

#### Scenario: Bad via
- **WHEN** host `pi` has `via: router` and no host is named `router`, or `a` has `via: b` and `b` has `via: a`
- **THEN** loading fails with an error naming the host

#### Scenario: Via list
- **WHEN** host `nas` has `via: [router, vpn]`
- **THEN** `nas` connects via `router` and via `vpn`
