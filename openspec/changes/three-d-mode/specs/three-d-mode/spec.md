## ADDED Requirements

### Requirement: 3D URLs
The app SHALL serve the 3D mode at `/3d` (the Prism scene), `/3d/prism` and `/3d/geofront`. Any other `/3d/<name>` SHALL redirect to `/3d`.

#### Scenario: Bookmark
- **WHEN** a browser opens `/3d/geofront`
- **THEN** the Geofront scene is shown, whatever mode the browser last used

### Requirement: Data-driven scenes
Both scenes SHALL be built only from services.yaml (groups, services, hosts with `kind` and `via`, internet) and the live status and Glances data, and SHALL update on each refresh without reloading. They SHALL work with any number of hosts and groups and any host names, and SHALL rebuild when live reload changes the groups, services or hosts.

#### Scenario: New service
- **WHEN** a service is added to services.yaml while a scene is open
- **THEN** the scene rebuilds with the new service within one refresh

#### Scenario: No hosts
- **WHEN** services.yaml has no `hosts:`
- **THEN** the Prism SYSTEM face shows only the internet panel (or is left out if there is no internet monitor either) and Geofront shows the districts only

### Requirement: Prism scene
The Prism scene SHALL put the dashboard's sections on the faces of a prism: STATUS (verdict, ONLINE, 24H UPTIME and RESPONSE figures, an incident card per down service), one face per group (a tile per service with its state and ping), and SYSTEM (one chip per host with Glances readings where present, internet latency history). Tabs, swipe and the arrow keys SHALL turn the prism; each tab SHALL show its face's worst state.

#### Scenario: Open a service
- **WHEN** a person taps a link tile on a group face
- **THEN** the service's URL opens, as on the Default page

#### Scenario: Copy tile
- **WHEN** a person taps a tile for a service with `copy:`
- **THEN** the text is copied and the tile confirms it

#### Scenario: Outage
- **WHEN** a service goes down
- **THEN** a red incident card with a running LOST FOR timer appears on STATUS, and that service's tile, its face's frame and tab turn red

### Requirement: Geofront machines
The Geofront scene SHALL place hosts by their `via` tree (the first entry is the parent; further entries are drawn as extra links) and shape them by `kind`: router, ap, firewall, gateway or modem as a mast; nas or storage as a reservoir; switch as a hub; vpn as a portal; server, vm or nuc as a tower; sbc as a small tower; anything else as a block.

#### Scenario: Unknown kind
- **WHEN** a host has `kind: printer`
- **THEN** it is drawn as a block

### Requirement: Geofront districts
Each group SHALL be a district with one building per service whose height follows the median of its last 10 pings. A down service or host SHALL show a red beam; a service with no monitor SHALL be an outline only.

#### Scenario: Slow service
- **WHEN** one service answers in 800 ms and another in 20 ms
- **THEN** the first building is taller

### Requirement: Geofront details
Tapping a structure, building or name tag SHALL open a detail card, and a tour bar SHALL list the overview, each host and each group.

#### Scenario: Detail card
- **WHEN** a person taps a building
- **THEN** a card shows the service's state, current and median response time, 24 h uptime, recent history and an OPEN or COPY action

### Requirement: Surface fallback
3D panels SHALL be placed with CSS 3D transforms by default. With `?render=hic` and a browser that supports HTML-in-Canvas, they SHALL instead be drawn into the WebGL scene with HTML-in-Canvas. Both SHALL keep panels clickable and focusable. Without WebGL, `/3d` SHALL show a notice with a link to the Default page.

#### Scenario: Default drawing
- **WHEN** a browser that supports HTML-in-Canvas opens `/3d`
- **THEN** the panels are CSS 3D panels

#### Scenario: Opt in
- **WHEN** a browser that supports HTML-in-Canvas opens `/3d/prism?render=hic`
- **THEN** the panels are drawn into the WebGL scene

### Requirement: 3D loads on demand
three.js and the scene code SHALL be bundled with the app, served by it, and fetched only when a 3D page opens.

#### Scenario: Default page
- **WHEN** a browser opens `/` in Default mode
- **THEN** no 3D scene code is downloaded
