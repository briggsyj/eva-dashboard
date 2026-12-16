# Proposal

## Why

The hero nameplate shows `network:`, but `network:` names the map's centre (for John, INTERNET: the wider internet the router reaches). The site itself (his servers on Tailscale) needs its own name.

## What Changes

- New optional top-level `site:`: the name on the hero nameplate (総合監視 · <site>). Default: the page `title`.
- `network:` labels only the map's centre node.

## Capabilities

### Modified Capabilities

- `dashboard-config`: top-level `site`; `network` no longer sets the nameplate.

## Questions and answers

1. Separate the nameplate from `network:` with a `site:` defaulting to the title? **Yes** (John, 16 Dec); his is THE DUCKPOND.
