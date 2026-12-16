# Spec Delta

## ADDED Requirements

### Requirement: Site favicon
The optional top-level `favicon:` SHALL set the browser-tab icon: an image file (`.svg`, `.png`, `.jpg`, `.jpeg`, `.ico`) relative to the `services.yaml` folder, which the dashboard serves, or an http(s) or `data:image/` URL. A missing or non-image file SHALL log a warning and use the built-in icon (an orange hexagon on black), as does no `favicon:`. An invalid value SHALL be a config error.

#### Scenario: Default icon
- **WHEN** `favicon:` is absent
- **THEN** the browser tab shows the built-in hexagon icon

#### Scenario: Icon file
- **WHEN** `favicon: favicon.svg` and that file sits next to `services.yaml`
- **THEN** the dashboard serves that file as the browser-tab icon

#### Scenario: Icon file missing
- **WHEN** `favicon: favicon.svg` and no such file exists
- **THEN** the dashboard logs a warning and shows the built-in icon

#### Scenario: Icon URL
- **WHEN** `favicon: https://example.lan/duck.svg`
- **THEN** the page's icon link points at that URL

#### Scenario: Data URL
- **WHEN** `favicon:` is a `data:image/svg+xml;base64,…` URL
- **THEN** the browser tab shows that image without the dashboard fetching anything

#### Scenario: Invalid value
- **WHEN** `favicon: duck.txt`
- **THEN** the config check reports that `favicon` must be an image file path, an http(s) URL or a data:image URL

### Requirement: Home-screen icon
The dashboard SHALL serve a PNG home-screen icon (180×180, `apple-touch-icon`) made from the configured favicon, or from the built-in icon when none is set. An SVG favicon SHALL be converted to PNG; a PNG or JPEG SHALL be served as is. If the configured icon cannot be fetched or read, the built-in icon SHALL be served instead.

#### Scenario: SVG favicon on a phone
- **WHEN** `favicon:` is an SVG URL and the dashboard is added to a phone's home screen
- **THEN** the home-screen icon is a 180×180 PNG of that SVG

#### Scenario: Icon unreachable
- **WHEN** the favicon URL cannot be fetched
- **THEN** the home-screen icon falls back to the built-in hexagon
