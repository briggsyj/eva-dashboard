## ADDED Requirements

### Requirement: Starting view setting
The optional top-level `view:` SHALL be one of `default`, `3d`, `prism` or `geofront` (`3d` means `prism`), default `default`. Any other value SHALL be an error.

#### Scenario: Bad value
- **WHEN** `view: map` is set
- **THEN** loading fails with an error naming `view` and the allowed values
