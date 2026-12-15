# Design

## Context

See proposal.md for why. The specs were written by reading the code at commit `de17621` (`app/server/*`, `app/lib/status.ts`, `app/routes/*`, `app/components/*`) and the mock server, not from earlier plans. They describe behaviour as it is, including parts that may not be intended (see Open Questions).

## Goals / Non-Goals

**Goals:**
- One spec per durable capability, so later changes can modify a requirement without touching unrelated ones.
- Requirements that are observable: what a user sees on the page, what the endpoints return, what the config accepts.

**Non-Goals:**
- Any code change, including fixes for the open questions below.
- Visual detail that can change without changing behaviour: colours, exact layout, fonts, component choice.
- Things not built yet: Docker deployment, the Kuma check script, tests, a dedicated wall-tablet layout.

## Decisions

- **Four capabilities split by data source and audience.** `dashboard-config` (what the owner edits), `kuma-status` and `host-metrics` (the two data sources and their endpoints), and `status-dashboard` (what household members see). Alternative: one `dashboard` spec. Rejected because a change to Glances parsing would then reopen the whole page's requirements.
- **The health endpoint lives in `status-dashboard`.** It reports on the app, not on Kuma or Glances.
- **Timings and defaults are in the specs** (10 s status cache, 300 s page re-read, 8 s and 4 s timeouts, 60 CPU samples, 48 heartbeats, 15% disk minimum, 90% CPU limit). They are observable and are what the user would ask about; changing them should go through a change.
- **Layout is described by panel, not position.** A future tablet layout can rearrange panels without changing these requirements.

## Risks / Trade-offs

- [Specs describe unverified data shapes] The Kuma response shapes and Glances v4 field names come from their documentation and the mock server, not from the owner's instances. → A later change adds the Kuma/Glances check script; if the real shapes differ, that change modifies `kuma-status` or `host-metrics`.
- [Baseline enshrines accidental behaviour] → The items under Open Questions are recorded here so a later change can decide them deliberately.

## Migration Plan

None: no code or deployment changes. After review, archive the change to create `openspec/specs/`.

## Open Questions

- The ONLINE figure and "N of M monitors responding" count every monitor on the status page, including the machines and the internet monitor, not only services. Should they count services only?
- The outage timers stop at 9:59:59 with "10H+". Is a longer outage worth showing in days?
- Duplicate names are only compared among services that pass the other checks, so a duplicate of a broken entry surfaces only after that entry is fixed. Should every duplicate be reported at once?
- With no machine running Glances, the CPU panel reads "WAITING FOR CPU SAMPLES…" indefinitely. Should it say Glances is not configured instead?
- A broken `services.yaml` is logged at start-up, and the page then fails with an error page rather than a friendly message. Should the page explain the config error instead?
