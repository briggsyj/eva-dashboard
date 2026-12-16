# Design

## Context

`parseConfig` already accepts any number of hosts and nothing in the server or page keys on a host name. The machine map (`EvaSystemMap`) supports `group` on nodes and a `clusters` layout, chosen automatically when any node has a group; `SystemSection` never sets it. The mock (`mock/kuma.mjs`) starts one Glances server per host with a `glances` URL but takes load figures from a table keyed on `NUC` / `NAS`.

## Decisions

### `group` is a free-text label
`group: proxmox` on several hosts puts them in one cluster. No separate `groups:` list: the label is printed upper-cased on the cluster frame, and clusters appear in the order their first host appears. An empty or non-string value counts as no group. A group is display only; it changes no metric or status rule.

### Links
Ungrouped hosts link to HOME-NET as now. In each group the first host is the hub: HOME-NET links to it and it links to the others. That draws the cluster as one branch without claiming anything about the real network.

### HOME-NET in the centre when grouped
When any host has a group, HOME-NET is drawn as the centre plate and the clusters (and the ungrouped hosts) radiate from it. Without groups the map is drawn exactly as before.

### Room for more than two machines
With three or more hosts the machine map and the RAM/network tiles each take a full row, and the tiles wrap into as many columns as fit, so a third or fourth machine does not shrink the map or stretch the panel.

### Lost verdict
Unchanged: names of lost hosts. A whole lost group is still listed host by host; no group verdict.

### Mock profiles
A small string hash of the host name seeds CPU, RAM, disk and network levels, so any name gets stable, distinct readings.

## Risks / Trade-offs

- [Many groups crowd the map] → the clusters layout already pushes groups apart until nothing overlaps and the map scrolls sideways below its minimum scale.

## Open Questions

- None.
