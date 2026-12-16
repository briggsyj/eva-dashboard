## MODIFIED Requirements

### Requirement: Quicklinks
The page SHALL list every configured service as a tile in its group, in config order, showing its icon, name, description and a status lamp. Selecting a link tile SHALL open the service's URL. Selecting a copy tile SHALL copy its text to the clipboard, also on a plain-http page, and show COPIED on the tile for two seconds, or COPY FAILED with the text shown in place of the description.

#### Scenario: Open a service
- **WHEN** a user selects the Frigate tile
- **THEN** the browser opens the Frigate URL from the config

#### Scenario: Copy a game server address
- **WHEN** a user selects a tile with `copy: "192.168.1.50:16261"`
- **THEN** the clipboard holds 192.168.1.50:16261, the page does not navigate, and the tile shows COPIED
