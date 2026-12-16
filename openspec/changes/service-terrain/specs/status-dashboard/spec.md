# Spec Delta

## ADDED Requirements

### Requirement: Service terrain
The last section of the page SHALL be a 3D terrain with one hill per service that has a Kuma monitor, grouped by the service's `group`. A hill's height SHALL be the median response time of its last 10 heartbeats with a reply, and zero when it is down or has none. Every hill SHALL have a hover tooltip with its name and that time. Down hills SHALL be marked red with a spike, pending amber, standby blue, and hills slower than 300 ms yellow. Without WebGL the section SHALL show a note instead. It SHALL need no new configuration.

#### Scenario: One down, one slow
- **WHEN** Immich is down and Grafana's median response is 420 ms
- **THEN** Immich's hill is flat with a red marker and spike, and Grafana's hill stands 420 ms tall with a yellow marker

#### Scenario: No WebGL
- **WHEN** the browser has no WebGL
- **THEN** the terrain section shows a note and the rest of the page works as before
