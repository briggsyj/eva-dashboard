## ADDED Requirements

### Requirement: Glances login
When a host has Glances login settings, every Glances request SHALL carry HTTP Basic credentials. An HTTP 401 SHALL be that machine's error, SHALL NOT trigger the version fallback, and SHALL say whether a login is missing or was refused.

#### Scenario: Login needed but not configured
- **WHEN** a machine's Glances answers 401 and the host has no login settings
- **THEN** the machine has no metrics and an error saying Glances wants a login

#### Scenario: Wrong password
- **WHEN** a machine's Glances answers 401 to the configured login
- **THEN** the machine has no metrics and an error saying Glances refused the user name or password
