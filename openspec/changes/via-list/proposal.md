# Proposal

## Why

`via` names one device, but a machine can be reachable through more than one: on the LAN through the router and also over a VPN such as Tailscale, with the router and the VPN not linked to each other. Today the map can only show this as a chain (router → VPN → machine), which is wrong.

## What Changes

- `via` accepts a single host name (as now) or a list of host names.
- The map draws a link from every listed device. The first one decides the machine's cluster, as `via` does today.
- Each listed name is checked like a single `via`: it must name another host, must not repeat, and no chain of `via` links may loop.
- Existing single-value configs behave exactly as before.

## Capabilities

### Modified Capabilities

- `dashboard-config`: `via` may be a list.
- `status-dashboard`: one link per `via` entry; the first decides the cluster.

## Questions and answers

1. Should a machine link to several devices? **Yes** (John, 16 Dec): The Puddle and The Pond both connect to Wireless Penguin and to Tailscale, which are not connected to each other.
2. Which device decides the cluster? No answer; the first listed (design.md).
