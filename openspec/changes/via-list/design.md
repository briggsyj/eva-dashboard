# Design

`HostView.via` becomes a list of names (empty for none). The config accepts a string or a list of strings; blanks are dropped.

The first entry is the primary: the root and cluster are found by following first entries, so layout is unchanged for single-value configs. Every entry gets a link (weight 2). A device reached only as a second entry does not become a cluster hub; it stays where it would be without `via` children and its extra links cross to the cluster.

Loop check: depth-first search over all `via` edges.

## Open Questions

- Whether a secondary `via` should also pull a device into a cluster. Left out: two hubs cannot share one cluster in the component.
