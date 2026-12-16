# deployment Specification

## Purpose

Defines how the dashboard is packaged, published and run on the machine that hosts it, so that installing, updating and reconfiguring it needs only Docker Compose and an edited `services.yaml`.

## Requirements

### Requirement: Published image
A container image of the app SHALL be published to `ghcr.io/briggsyj/eva-dashboard` for linux/amd64. Publishing a GitHub Release SHALL publish that release's commit as the version, `major.minor` and, unless it is a pre-release, `latest`. A push to `main` SHALL publish `edge`. A manual run on another branch SHALL publish the branch name. Each publish SHALL also tag `sha-<short>`.

#### Scenario: Release published
- **WHEN** the owner publishes the GitHub Release `v1.0.0`
- **THEN** `ghcr.io/briggsyj/eva-dashboard:1.0.0`, `:1.0` and `:latest` are published from that release's commit, and the server gets it with `docker compose pull`

#### Scenario: Pre-release
- **WHEN** the owner publishes `v1.1.0-rc.1` marked as a pre-release
- **THEN** `:1.1.0-rc.1` is published and `:latest` still points to the last full release

#### Scenario: Push to main
- **WHEN** a commit is pushed to `main`
- **THEN** `:edge` is rebuilt from it and `:latest` is unchanged

#### Scenario: Other branches
- **WHEN** a commit is pushed to any other branch, or a pull request is opened
- **THEN** the checks and the image build run, and nothing is published

### Requirement: Checked before publishing
An image SHALL be published only after typecheck, tests and spec validation pass and the built image has passed a smoke test: it starts with a mounted config, reports healthy, serves `/healthz` and the page, and runs as a non-root user.

#### Scenario: Failing test
- **WHEN** a test fails on the commit of a release being published
- **THEN** no image is published for it and `latest` keeps pointing to the last good release

### Requirement: Image contents
The image SHALL contain the built app and its production dependencies only, and SHALL run as a non-root user. It SHALL NOT contain a `services.yaml`; the config always comes from outside the image.

#### Scenario: No config mounted
- **WHEN** the container starts without a config file at its config path
- **THEN** the app logs an error naming the missing path, and the page answers with an error instead of a dashboard built from sample data

### Requirement: Compose service
The repository SHALL provide a `docker-compose.yml` that runs the published image on any Docker host, publishes the dashboard on host port 8088, and restarts it unless it was stopped by hand.

#### Scenario: First start
- **GIVEN** `services.yaml` and `.env` next to `docker-compose.yml`
- **WHEN** the owner runs `docker compose up -d`
- **THEN** the dashboard is reachable at `http://<docker-host>:8088/`

#### Scenario: Reboot
- **WHEN** the Docker host reboots
- **THEN** the dashboard starts again without manual action

### Requirement: Config mount
The compose service SHALL mount the host's `services.yaml` read-only into the container and point the app at it. Applying a config edit SHALL need only a container restart, not a rebuild or re-pull.

#### Scenario: Config edit
- **WHEN** the owner edits `services.yaml` and runs `docker compose restart`
- **THEN** the dashboard shows the edited services

#### Scenario: Read-only
- **WHEN** anything in the container tries to write to the mounted config
- **THEN** the write fails and the host file is unchanged

### Requirement: Environment settings
The compose service SHALL pull `latest` by default, or the tag named by `EVA_TAG`, and SHALL pass `KUMA_URL` and `STATUS_SLUG` from a `.env` file (with an `.env.example` in the repository), and SHALL allow the other settings the app reads (`POLL_*`, `SYSTEM_SAMPLE_MS`, `TZ`) to be set the same way. Kuma and Glances are reached by LAN address; the compose file SHALL NOT run Kuma or Glances.

#### Scenario: Kuma by LAN address
- **WHEN** `.env` sets `KUMA_URL=http://192.168.1.20:3001` and `STATUS_SLUG=home`
- **THEN** the dashboard reads the `home` status page at that address

#### Scenario: Missing Kuma setting
- **WHEN** `.env` does not set `KUMA_URL`
- **THEN** `docker compose up` refuses to start with a message naming `KUMA_URL`

### Requirement: Local time
The container SHALL use the time zone given by `TZ` (default UTC), so that local times on the server match the household's clock.

#### Scenario: Time zone set
- **WHEN** `.env` sets `TZ=Asia/Tokyo`
- **THEN** the container's local time is Japan Standard Time

### Requirement: Container health
The container SHALL report healthy when `/healthz` answers, independent of Kuma and Glances.

#### Scenario: Kuma down
- **WHEN** Uptime Kuma is unreachable
- **THEN** the container still reports healthy and the page shows its stale state

#### Scenario: App hung
- **WHEN** `/healthz` does not answer within the health check timeout several times in a row
- **THEN** Docker reports the container unhealthy

### Requirement: Release workflow
A manually started workflow SHALL cut a release from `main` given a semver version: it SHALL run the same checks and image build as CI, publish the image tags a published release gets, and then create the `v<version>` tag and GitHub Release on that commit. It SHALL refuse a malformed version, an existing tag, or a branch other than `main`.

#### Scenario: Release cut by the workflow
- **WHEN** the owner (or a Claude session) starts the release workflow with version `1.0.0`
- **THEN** `:1.0.0`, `:1.0` and `:latest` are published, and then the GitHub Release `v1.0.0` is created on the same commit

#### Scenario: Checks fail
- **WHEN** a test fails on `main` during the release workflow
- **THEN** no image is published, and no tag or release is created

#### Scenario: Tag exists
- **WHEN** the release workflow is started with a version whose tag already exists
- **THEN** it stops before building anything
