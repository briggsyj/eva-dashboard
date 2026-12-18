# Spec Delta

## ADDED Requirements

### Requirement: Internal services
A service with `internal: true`, or in a group named in the top-level `internal_groups:` (case-insensitive), SHALL be internal. An `internal_groups` entry that matches no group SHALL log a warning.

#### Scenario: Group flagged
- **WHEN** `internal_groups: [Infra]`
- **THEN** every service in group INFRA is internal

#### Scenario: Single service
- **WHEN** a service has `internal: true`
- **THEN** it is internal and the rest of its group is not
