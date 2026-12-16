## MODIFIED Requirements

### Requirement: Config file location and lifetime
The app SHALL read its configuration from the file named by `CONFIG_PATH`, defaulting to `./services.yaml`. It SHALL watch the file, and the favicon file it names, and apply a saved edit within a few seconds without a restart. A new file SHALL replace the running configuration only if it is valid.

#### Scenario: Default path
- **WHEN** `CONFIG_PATH` is not set
- **THEN** the app reads `./services.yaml`

#### Scenario: Edit without restart
- **GIVEN** the app is running
- **WHEN** the owner saves a valid edit to the config file
- **THEN** the app uses the new configuration within a few seconds, without a restart

#### Scenario: Invalid edit
- **GIVEN** the app is running with a valid configuration
- **WHEN** the owner saves a config file with problems
- **THEN** the app logs every problem, keeps the last good configuration and shows a notice that the file has errors
- **AND** when the file is fixed, the notice goes and the fixed configuration is used

#### Scenario: Invalid at start
- **WHEN** the config file is invalid when the app starts
- **THEN** the page reports the error, and fixing the file brings the dashboard up without a restart

#### Scenario: Open tabs follow
- **GIVEN** a dashboard tab is open
- **WHEN** the configuration changes
- **THEN** the tab shows the new configuration within 60 seconds without the user reloading it

#### Scenario: Favicon edit
- **WHEN** the owner replaces the favicon file named in the config
- **THEN** the dashboard serves the new icon within a few seconds

#### Scenario: Unreadable file
- **WHEN** the config file does not exist or cannot be read
- **THEN** the app reports an error naming the path and the reason, and keeps any last good configuration
