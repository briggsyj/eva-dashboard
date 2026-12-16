# Design

## Cluster from `via`
Each host's root is found by following `via` until a host has none. A root with at least one `via` descendant is a hub: it gets `hub: true`, and it and all its descendants share one cluster. The cluster is the root's `group` when it has one, otherwise a cluster named after the root. A descendant's own `group` is ignored; `via` wins, so a host is never in two places.

## Links
- `via` set: link from the `via` host (weight 2).
- else in a group and not its hub: link from the group's hub (as before, weight 2).
- else: link from the network node (weight 3).

The network node is drawn as the centre plate whenever any cluster exists, as before.

## Validation
`via` is matched against host names exactly. Unknown names, self references and loops are reported with the host's index and name, like other host errors.

## Open Questions
None.
