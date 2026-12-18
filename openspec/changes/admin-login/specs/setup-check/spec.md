# Spec Delta

## ADDED Requirements

### Requirement: Internal services need a password
The setup check SHALL warn when services are internal but `ADMIN_PASSWORD` is not set, because then everyone sees them.

#### Scenario: No password
- **WHEN** a service is internal and `ADMIN_PASSWORD` is empty
- **THEN** the check prints a WARN saying internal services are visible to everyone
