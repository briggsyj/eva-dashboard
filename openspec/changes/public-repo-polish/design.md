# Design

## Context

See proposal.md for why. The README today holds the install guide, a Glances section, a `services.yaml` reference, the setup check, CI and image tags, releasing, development, the full environment table, security, contributing and license. `docs/` holds only `screenshot.png`. Three changes under `openspec/changes/` are finished but not archived; `initial-release` adds the `deployment` and `setup-check` capabilities, so archiving it creates those main specs.

## Goals / Non-Goals

**Goals:**
- A README a newcomer reads top to bottom once: what, screenshot, install, configure, use, then pointers.
- Every piece of the current README still exists somewhere, so nothing is lost in the move.

**Non-Goals:**
- No change to application code, the image, the workflows, `docker-compose.yml`, `.env.example` or the sample `services.yaml` beyond comments, if any.
- No Code of Conduct, changelog file, docs site or new screenshot.

## Decisions

- **README order:** title and tagline, four badges, screenshot, features table (kept, shortened), how it fits together (kept), Install, Configure (`services.yaml`, icons, Kuma, Glances, host groups), Use (open, edit, update, pin, check), Security in two lines with a link to `SECURITY.md`, Contributing and Development as links, License, then the Evangelion UI credit as the last section. Alternative: a minimal README linking out to docs for configuration; rejected because installing should need only the README.
- **Where moved material goes:** `docs/development.md` for local setup, mock, checks, CI and image tags, releasing; `docs/configuration.md` for the full environment table and the full `services.yaml` field reference, which the README summarises. `CONTRIBUTING.md` covers the OpenSpec workflow and what a PR needs, and links to `docs/development.md`. AGENTS.md stays as it is (agents read it).
- **Badges:** CI (workflow badge), latest release (shields `github/v/release`), image (GHCR link), license. The stack and tooling badges go.
- **Credit:** a final "Credits" section naming Evangelion UI by Soham Waychal with the link, then the icon sets. THIRD_PARTY_NOTICES's EVA-UI heading becomes "Evangelion UI (EVA-UI)" with the same link.
- **Archiving:** edit the three changes' spec deltas to replace NUC wording with "the machine that runs the dashboard" and `<nuc>` with `<host>`, tick `release-workflow` 1.4 citing the v1.1.0 run, then `openspec archive` each in order `initial-release`, `homelab-icon-sets`, `release-workflow`. Proposal and design documents in those changes stay as written (history), as `generic-hosts` decided.
- **Issue templates:** YAML issue forms (bug, feature) plus `config.yml` with blank issues allowed. Bug form asks for image tag, browser, what happened, redacted config and `check:kuma` output.

## Risks / Trade-offs

- [Links into the old README anchors break] → keep the old section names where they survive; the moved sections are linked from the README.
- [Archiving merges deltas that conflict with specs changed since] → run `openspec validate --all --strict` after each archive and fix wording only.
- [SECURITY.md points to a route that is off] → see Open Questions; it ships with whichever route is enabled at merge time.

## Open Questions

- Private vulnerability reporting: off for now. SECURITY.md says to use **Security → Report a vulnerability** when it is shown, and otherwise to open an issue asking for a contact, without details. Enabling it later needs no doc change.
- Repository topics and description: a settings change outside this PR, done only if John agrees.
