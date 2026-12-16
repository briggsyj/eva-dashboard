## MODIFIED Requirements

### Requirement: Service fields
Each service SHALL have a non-empty `name`, `icon`, `description` and `group`, and exactly one of `url` or `copy`. The `url` SHALL be an absolute http or https URL. `copy` SHALL be the text the tile copies. Service names SHALL be unique, ignoring case, among services that pass the other checks.

#### Scenario: Missing fields
- **WHEN** a service lacks `icon` and both `url` and `copy`
- **THEN** loading fails with an error naming the service's position, its name if given, and the missing fields

#### Scenario: Invalid URL
- **WHEN** a service's `url` is `home.lan` or `ftp://home.lan`
- **THEN** loading fails with an error saying the url must be an absolute http(s) URL

#### Scenario: Copy instead of URL
- **WHEN** a service has `copy: "192.168.1.50:16261"` and no `url`
- **THEN** it loads as a copy tile with that text

#### Scenario: Both URL and copy
- **WHEN** a service has both `url` and `copy`
- **THEN** loading fails with an error saying to set url or copy, not both

#### Scenario: Duplicate name
- **WHEN** two otherwise valid services are named `Mealie` and `mealie`
- **THEN** loading fails with a duplicate service name error for the second one

#### Scenario: Duplicate of an invalid service
- **WHEN** a service named `Mealie` has a bad URL and a later service is also named `mealie`
- **THEN** only the bad URL is reported; the later service is not reported as a duplicate
