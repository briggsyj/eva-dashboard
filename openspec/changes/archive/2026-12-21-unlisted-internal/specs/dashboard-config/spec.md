# Spec Delta

## MODIFIED Requirements

### Requirement: Internal services
A service with `internal: true`, or in a group named in the top-level `internal_groups:` (case-insensitive), SHALL be internal. An `internal_groups` entry of `Unlisted` SHALL also make the UNLISTED fallback group internal. An `internal_groups` entry that matches no group, other than `Unlisted`, SHALL log a warning.

#### Scenario: Group flagged
- **WHEN** `internal_groups: [Infra]`
- **THEN** every service in group INFRA is internal

#### Scenario: Single service
- **WHEN** a service has `internal: true`
- **THEN** it is internal and the rest of its group is not

#### Scenario: Unlisted flagged
- **WHEN** `internal_groups: [Unlisted]` and no service is in a group of that name
- **THEN** the UNLISTED fallback group is internal and no warning is logged
