# Spec Delta

## MODIFIED Requirements

### Requirement: Service icons
A service's `icon` SHALL name an icon in one of four sets, chosen by a prefix and matched without regard to case: no prefix or `si-` for Simple Icons, `mdi-` for Material Design Icons, `hl-` for Dashboard Icons and `sh-` for selfh.st icons. An unknown icon SHALL produce a warning in the log and a placeholder icon, not a failure.

#### Scenario: Known slug
- **WHEN** a service has `icon: Frigate`
- **THEN** the service is shown with the SimpleIcons Frigate icon

#### Scenario: Unknown slug
- **WHEN** a service has `icon: not-a-brand`
- **THEN** the log warns that the slug is not a SimpleIcons slug and the service is shown with a plain placeholder icon

#### Scenario: Material Design icon
- **WHEN** a service has `icon: mdi-puzzle`
- **THEN** the service is shown with the Material Design puzzle icon

## ADDED Requirements

### Requirement: Fetched icon sets
Dashboard Icons and selfh.st icons SHALL be fetched by the server, preferring the monochrome `-light` variant and SVG over PNG, cached, and served to the browser from the dashboard's own origin. Only icons named in the config SHALL be served.

#### Scenario: Dashboard Icons icon
- **WHEN** a service has `icon: hl-prowlarr`
- **THEN** the browser loads the icon from `/icons/hl/prowlarr` on the dashboard, and the server fetched it from the Dashboard Icons set

#### Scenario: Remote icon unavailable
- **WHEN** a service has `icon: sh-not-an-app`, or the server cannot reach the icon source
- **THEN** the log warns that the icon could not be fetched and the service is shown with the placeholder icon

#### Scenario: Only configured icons are served
- **WHEN** the browser asks for `/icons/hl/<name>` for a name no service uses
- **THEN** the server answers 404 without fetching anything

### Requirement: One-colour icons
Every service icon SHALL be drawn in one colour that follows the tile's state, whichever set it comes from.

#### Scenario: Service down
- **WHEN** a service with `icon: sh-seerr` is down
- **THEN** its icon is drawn in the alert colour like the rest of the tile
