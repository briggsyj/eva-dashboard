# Proposal

## Why

The repository is public under GPL-3.0, but it does not yet read like an open-source project. The README is about 290 lines that mix setup with development, CI and release material. There are no contributing guide, security policy or issue and PR templates. The README points people to GitHub's private vulnerability reporting, which is switched off. The credit for the UI library links to its author's homepage instead of the library. Three finished OpenSpec changes were never archived, and they still describe the owner's own hardware.

## What Changes

- A shorter README for people who want to run the dashboard. It covers what the dashboard is, a screenshot, installation (Docker Compose with `ghcr.io/briggsyj/eva-dashboard:latest`, and the `.env` variables), configuration (`services.yaml`, the icon prefixes `si-`/none, `sh-`, `hl-` and `mdi-`, Uptime Kuma, Glances, host groups and the map's `network`, `kind` and `via` from the map-topology change) and usage (opening the page, applying edits, updating, pinning a version, running the setup check). It ends with a credit and link to Evangelion UI (https://www.ff.bio/ui/evangelion).
- Four badges instead of eleven: CI, latest release, container image and license.
- Development, CI, image tags and releasing move to `docs/development.md`. The full environment-variable reference moves to `docs/configuration.md`, and the README keeps the common ones.
- New `CONTRIBUTING.md` (OpenSpec workflow, checks, mock), `SECURITY.md` (no login by design, how to report privately), `.github/ISSUE_TEMPLATE/` (bug report, feature request, config pointing questions to Discussions or issues) and `.github/pull_request_template.md`.
- `THIRD_PARTY_NOTICES.md` names the library "Evangelion UI (EVA-UI)" and links https://www.ff.bio/ui/evangelion.
- The `initial-release`, `homelab-icon-sets` and `release-workflow` changes are archived. Before archiving, their spec deltas lose the NUC wording ("the machine that runs the dashboard"), so the main specs stay host-agnostic. `release-workflow` task 1.4 is ticked: the Release workflow cut v1.1.0 successfully on 16 Dec.
- No Code of Conduct.

## Capabilities

### New Capabilities

- `project-docs`: what the repository documents for users and contributors, and where: the README's sections and credit, the development guide, and the community files.

### Modified Capabilities

None. The archived changes add `deployment` and `setup-check` and modify `status-dashboard` and `dashboard-config` with the requirements already reviewed in those changes, with only their wording made host-neutral.

## Impact

- Files: `README.md`, `THIRD_PARTY_NOTICES.md`, new `docs/development.md`, `docs/configuration.md`, `CONTRIBUTING.md`, `SECURITY.md`, `.github/ISSUE_TEMPLATE/*`, `.github/pull_request_template.md`; `openspec/changes/*` moved to `archive/`; `openspec/specs/` gains `deployment` and `setup-check`.
- No application code, image or workflow changes.
- Repository settings (private vulnerability reporting, topics) are outside this change; see design.md, Open Questions.

## Questions and answers

1. Add a Code of Conduct (Contributor Covenant)? **No.**
2. Turn on private vulnerability reporting and add repository topics through the API? **Asked what these are; not yet answered.** Settings stay unchanged; SECURITY.md gives a route that works either way (a private advisory if enabled, otherwise an issue asking for a contact, with no details).
3. Archive the stale changes in this PR or a separate one? **Same PR.**

The owner approved the plan on 16 Dec and asked for it to be merged.
