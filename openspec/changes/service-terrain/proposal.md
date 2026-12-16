# Proposal

## Why

The page shows each service's state but not how fast it answers. A terrain where every service is a hill, as tall as its response time, shows slow services and outages at a glance, using data the dashboard already reads from Kuma.

## What Changes

- New last section on the page, SERVICE TERRAIN: an EVA-UI Topographic Map with one hill per monitored service. Height is the median response time of its recent heartbeats; markers carry the state (down, pending, standby, slow) and a hover tooltip with the name and time.
- Hills are clustered by their `group:` in services.yaml.
- The EVA-UI `topo-map` component is copied into `app/components/evangelion/` without its fullscreen dialog (which needs `@ui-sdk/react`). It adds the `three` dependency, loaded only in the browser and only for this section.
- Without WebGL the section shows a short note instead of the map.
- No new configuration: existing services.yaml files work unchanged.

## Capabilities

### Modified Capabilities

- `status-dashboard`: a service terrain section.

## Questions and answers

1. Where does it go? **The last section on the page; the hero keeps its hex field** (John, 16 Dec).
2. Which monitors become hills? **Services only**; machines and the internet monitor have the system section (suggested, John said go ahead).
3. What sets the height? **The median ping of the last 10 heartbeats** (suggested, John said go ahead).
4. Layout? **Clustered by services.yaml group** (suggested, John said go ahead).
5. Which hills are flagged? **Down, pending, standby, and slow (median over 300 ms); every hill has a hover tooltip** (suggested, John said go ahead).
