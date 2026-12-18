## ADDED Requirements

### Requirement: Mode switch
The header SHALL show a DEFAULT | 3D switch on both modes; in 3D it SHALL also show a PRISM | GEOFRONT switch. Choosing a mode SHALL be remembered by the browser (cookie `eva-view`). The switch SHALL be hidden when the browser has no WebGL. Apart from the switch, the Default page SHALL be unchanged.

#### Scenario: Remembered
- **WHEN** a person picks 3D, Geofront, and later opens `/`
- **THEN** `/` redirects to `/3d/geofront`

#### Scenario: Back to Default
- **WHEN** a person picks DEFAULT in 3D
- **THEN** the Default page opens and `/` keeps opening it

### Requirement: Starting view
When the browser has not chosen a mode, `/` SHALL open the view named by `view:` in services.yaml, or the Default page when `view:` is absent or `default`.

#### Scenario: Wall screen
- **WHEN** `view: geofront` is set and a new browser opens `/`
- **THEN** it is redirected to `/3d/geofront`
