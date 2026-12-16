## MODIFIED Requirements

### Requirement: Compose service
The repository SHALL provide a `docker-compose.yml` that runs the published image on any Docker host, publishes the dashboard on host port `EVA_PORT` (default 8088), and restarts it unless it was stopped by hand.

#### Scenario: First start
- **GIVEN** `config/services.yaml` next to `docker-compose.yml`
- **WHEN** the owner runs `docker compose up -d`
- **THEN** the dashboard is reachable at `http://<docker-host>:8088/`

#### Scenario: Reboot
- **WHEN** the Docker host reboots
- **THEN** the dashboard starts again without manual action

### Requirement: Config mount
The compose service SHALL mount the host's `config/` folder read-only at `/config`, where the app reads `services.yaml` and any file it names (such as the favicon). Applying a config edit SHALL need no restart, rebuild or re-pull (see live reload). A compose file that mounts `services.yaml` as a single file at `/config/services.yaml` SHALL keep working.

#### Scenario: Config edit
- **WHEN** the owner edits and saves `config/services.yaml`
- **THEN** the dashboard shows the edited services without a restart

#### Scenario: Read-only
- **WHEN** anything in the container tries to write to the mounted config
- **THEN** the write fails and the host file is unchanged

#### Scenario: Older single-file mount
- **WHEN** a compose file mounts `./services.yaml:/config/services.yaml:ro`
- **THEN** the dashboard reads that file as before (edits saved by replacing the file are seen only after a restart)
