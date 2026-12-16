# Proposal

## Why

The system map links every machine to a hardcoded "HOME-NET" plate, or through its group's first machine. It cannot say how devices actually connect (a Pi behind a router, servers behind a switch), and routers, switches and access points look the same as servers.

## What Changes

- New optional top-level `network:` (text, default `HOME-NET`): the label of the map's centre node and of the hero nameplate.
- New optional `kind` on each host (free text: `router`, `switch`, `ap`, `server` …), shown when the node is selected and exposed as `data-kind` on the map node.
- New optional `via` on each host: the name of another host it connects through. The map links the host to that device instead of to the network, and draws a device with `via` children as the hub of a cluster labelled with its name (or with its own `group`, if it has one). Hosts without `via` behave as now.
- `via` naming an unknown host, the host itself, or forming a loop is a config error.
- Out of scope: tidy layout beyond two levels. A third level (router → switch → host) gets correct links but joins the top device's cluster rather than a cluster of its own.

## Capabilities

### Modified Capabilities

- `dashboard-config`: top-level `network`; hosts take `kind` and `via`.
- `status-dashboard`: the map's centre is labelled from `network`, and `via` draws real links and clusters.

## Questions and answers

Agreed with John in the project thread on 16 Dec 2026:

1. Is a richer `network:` block plus per-group config worth it? **No, too much; keep it minimal.**
2. Should the map show how devices relate? **Yes**, via a single `via:` field naming the upstream device.
3. Accept the two-level layout limit (links right, third level placed loosely)? **Yes, "looks good, implement this change".**
