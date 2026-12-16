# Proposal

## Why

The repository is public, but its README, sample config, comments, specs, tests and mock describe the owner's own setup: one Intel NUC running the dashboard and one Synology NAS. Other people run any number of machines (mini PCs, Raspberry Pis, Proxmox or Kubernetes clusters, NAS boxes, VMs) with names of their own. The code already accepts any list of `hosts:`, but nothing shows it, and machines that belong together (a cluster) cannot be shown as such.

## What Changes

- Docs, sample `services.yaml`, `.env.example`, `docker-compose.yml` comments and `openspec/config.yaml` describe "the machine that runs the dashboard" and "your machines", not the NUC and the NAS. The README diagram shows any number of machines with Glances.
- The README's "Glances on the Synology DS420+" section becomes a generic "Glances on a NAS" note (Synology, QNAP, TrueNAS, Unraid), with Synology's `/volume1` as one example of a non-root `disk`.
- New optional `group` on each host. Hosts with the same group are drawn as one cluster on the system map, linked to the home network through the group's first host; hosts without a group stay linked directly to the home network, as today.
- Examples in specs, tests and the sample config use neutral names (`server-1`, `server-2`, `storage`, `disk: /mnt/data`).
- The mock serves Glances for every configured host, with a load profile derived from the host's name rather than a table keyed on `NUC` and `NAS`. `mock/services.yaml` has four hosts: two in a cluster, one storage box, and one without Glances.
- The finished `initial-release` and `homelab-icon-sets` change documents are history and are left as they are.

## Capabilities

### Modified Capabilities

- `dashboard-config`: `hosts:` entries take an optional `group`; examples become neutral.
- `status-dashboard`: the machine map draws grouped hosts as clusters.
- `host-metrics`: examples become neutral.

## Questions and answers

1. Should hosts get an optional group so the map draws clusters, or stay wording only? **Yes, add groups.**
2. Neutral example names such as `server-1`, `server-2`, `storage` with `disk: /mnt/data`, and `/volume1` only as a Synology example? **Yes.**
3. Turn "Glances on the DS420+" into a generic "Glances on a NAS" note? **Rewrite it.**
4. Mock with three or four hosts, one without Glances, profiles from the name? **Yes.**
5. Leave finished change documents as they are? No answer; left as they are (history).

The owner also asked for the change to be specified, opened as a PR, merged and released.
