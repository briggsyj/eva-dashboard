# Spec Delta

## Purpose

Defines what the repository documents for people who run the dashboard and for people who change it, and where each lives, so a newcomer can install it from the README alone.

## ADDED Requirements

### Requirement: README for users

The README SHALL describe what the dashboard is, show a screenshot, and give installation, configuration and usage instructions that need nothing outside the README, `docker-compose.yml`, `.env.example` and the sample `services.yaml`. It SHALL NOT name a particular host, vendor or count of machines as the expected setup.

#### Scenario: Installing from the README

- **WHEN** a reader follows the README's installation section
- **THEN** it tells them to put `docker-compose.yml`, `.env` (from `.env.example`) and `services.yaml` in one folder and run `docker compose up -d`, pulling `ghcr.io/briggsyj/eva-dashboard:latest`
- **AND** it lists the `.env` variables `KUMA_URL`, `STATUS_SLUG`, `TZ` and `EVA_TAG` with what each does

#### Scenario: Configuring from the README

- **WHEN** a reader looks for how to configure the dashboard
- **THEN** the README explains `services.yaml` (title, internet monitor, hosts, services), the icon prefixes (none or `si-`, `sh-`, `hl-`, `mdi-`) with where to find names, the Uptime Kuma status page and `monitor` names, Glances on each host, and the optional host `group`

#### Scenario: Using the dashboard

- **WHEN** a reader looks for day-to-day use
- **THEN** the README says where the page is served, how to apply an edit to `services.yaml`, how to update or pin a version, and how to run the setup check

### Requirement: Credit to Evangelion UI

The README SHALL end with a credit to Evangelion UI that links to https://www.ff.bio/ui/evangelion, and `THIRD_PARTY_NOTICES.md` SHALL link the same page.

#### Scenario: Reading the end of the README

- **WHEN** a reader reaches the bottom of the README
- **THEN** the last section credits Evangelion UI by name with a link to https://www.ff.bio/ui/evangelion

### Requirement: Developer and contributor docs outside the README

Development (local setup, mock, checks), CI and image tags, and cutting a release SHALL be documented under `docs/`, and contributing SHALL be documented in `CONTRIBUTING.md`. The README SHALL link to both and SHALL NOT repeat them.

#### Scenario: A contributor looks for how to run the app locally

- **WHEN** a contributor follows the README's link for development
- **THEN** `docs/development.md` covers installing dependencies, the mock Kuma and Glances, `npm run dev:mock`, `npm run typecheck`, `npm test`, CI and image tags, and the Release workflow

### Requirement: Community files

The repository SHALL have `CONTRIBUTING.md`, `SECURITY.md`, issue templates for bug reports and feature requests, and a pull request template. `SECURITY.md` SHALL state that the dashboard has no login by design and must stay off the public internet, and SHALL give a private way to report a vulnerability that works with the repository's current settings.

#### Scenario: Opening a new issue

- **WHEN** someone opens a new issue on GitHub
- **THEN** they can choose a bug report or a feature request template, and the bug report asks for the image tag, the relevant `services.yaml` and `.env` (with addresses removed) and the setup check's output

#### Scenario: Reporting a vulnerability

- **WHEN** someone reads `SECURITY.md`
- **THEN** it gives a private reporting route that is enabled on the repository
