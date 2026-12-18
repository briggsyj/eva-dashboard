## ADDED Requirements

### Requirement: Bookmarkable 3D page
`/3d/prism?page=<face>` SHALL open that face and `/3d/geofront?page=<group or host>` SHALL focus that district or open that host's card, where the name is lower case with runs of other characters as `-`. Moving to another page SHALL update `page` in the address without adding a history entry; the start page (STATUS, OVERVIEW) SHALL have no `page`.

#### Scenario: Bookmark a group
- **WHEN** a browser opens `/3d/geofront?page=downloads`
- **THEN** the camera focuses the Downloads district and the DOWNLOADS tour button is active

#### Scenario: Turn the prism
- **WHEN** a person picks the MEDIA tab on the Prism
- **THEN** the address becomes `/3d/prism?page=media`

### Requirement: Geofront building names
In Geofront, pointing at a building or machine SHALL show which it is, and while a district is in focus each of its buildings SHALL show its service name and response time on a label joined to its tower.

#### Scenario: Hover
- **WHEN** the mouse is over a building
- **THEN** that building's name label shows and the cursor becomes a pointer

### Requirement: Geofront card in view
The detail card SHALL be framed between the bottom of the header and the top of the tour bar.

#### Scenario: Tap a building
- **WHEN** a person taps a building
- **THEN** the whole card is visible and not covered by the header or the tour bar

