# Spec Delta

## ADDED Requirements

### Requirement: Site favicon
The optional top-level `favicon:` SHALL set the browser-tab icon to the given URL, which MUST be an `http://`, `https://` or `data:image/` URL. Without it, the dashboard SHALL use a built-in neutral icon (an orange hexagon on black). An invalid value SHALL be reported as a config error, like other invalid fields.

#### Scenario: Default icon
- **WHEN** `favicon:` is absent
- **THEN** the browser tab shows the built-in hexagon icon

#### Scenario: Custom icon
- **WHEN** `favicon: https://example.lan/duck.svg`
- **THEN** the page's icon link points at that URL

#### Scenario: Data URL
- **WHEN** `favicon:` is a `data:image/svg+xml;base64,…` URL
- **THEN** the browser tab shows that image without the dashboard fetching anything

#### Scenario: Invalid value
- **WHEN** `favicon: duck.svg`
- **THEN** the config check reports that `favicon` must be an http(s) or data:image URL

### Requirement: Home-screen icon
The dashboard SHALL serve a PNG home-screen icon (180×180, `apple-touch-icon`) made from the configured favicon, or from the built-in icon when none is set. An SVG favicon SHALL be converted to PNG; a PNG or JPEG SHALL be served as is. If the configured icon cannot be fetched or read, the built-in icon SHALL be served instead.

#### Scenario: SVG favicon on a phone
- **WHEN** `favicon:` is an SVG URL and the dashboard is added to a phone's home screen
- **THEN** the home-screen icon is a 180×180 PNG of that SVG

#### Scenario: Icon unreachable
- **WHEN** the favicon URL cannot be fetched
- **THEN** the home-screen icon falls back to the built-in hexagon
