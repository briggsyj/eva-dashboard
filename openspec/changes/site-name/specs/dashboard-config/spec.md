# Spec Delta

## MODIFIED Requirements

### Requirement: Network label
The optional top-level `network:` SHALL set the label of the system map's centre node, default `HOME-NET`.

#### Scenario: Default
- **WHEN** `network:` is absent
- **THEN** the centre node is labelled HOME-NET

## ADDED Requirements

### Requirement: Site name
The optional top-level `site:` SHALL set the name on the hero nameplate, default the page `title`.

#### Scenario: Site set
- **WHEN** `site: THE LAB` and `network: INTERNET`
- **THEN** the nameplate reads 総合監視 · THE LAB and the map's centre reads INTERNET
