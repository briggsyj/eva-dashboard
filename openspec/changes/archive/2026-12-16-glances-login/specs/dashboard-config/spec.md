## ADDED Requirements

### Requirement: Glances login settings
A host MAY set `glances_password_env`, the name of an environment variable holding its Glances password, and `glances_user` (default `glances`). The password SHALL be read from the environment, never from `services.yaml`, and SHALL NOT be sent to the browser. A named variable that is unset or empty SHALL be a config error naming the host and the variable.

#### Scenario: Password from the environment
- **WHEN** a host has `glances_password_env: GLANCES_PASSWORD_SERVER1` and `.env` sets it
- **THEN** the server logs in to that host's Glances as `glances` with that password

#### Scenario: Variable not set
- **WHEN** a host names `GLANCES_PASSWORD_SERVER1` and the environment does not set it
- **THEN** loading fails with an error naming the host and `GLANCES_PASSWORD_SERVER1`
