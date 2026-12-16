## ADDED Requirements

### Requirement: Responsive layout
The page SHALL fit any viewport from 360 px wide without scrolling sideways. On narrow screens panels SHALL stack rather than shrink below their content, and service names on quicklink tiles SHALL NOT be cut short by their state tag on tablets.

#### Scenario: Phone during an incident
- **WHEN** the page is open on a 390 px wide phone while Immich is down
- **THEN** the page does not scroll sideways and Immich's timer shows its digits above its details

#### Scenario: Tablet tile with a long tag
- **WHEN** the page is 820 px wide and Nextcloud is STANDBY · DOWN
- **THEN** the tile shows the full name Nextcloud with the tag on its top edge
