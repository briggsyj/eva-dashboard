# Design

`parseConfig` takes the environment (default `process.env`) so tests can pass one. It builds the `Authorization` value once into `HostConfig.glancesAuth`; the page loader already copies only the public host fields to the browser.

Checked against the Glances 5.0.0 source: the auth middleware accepts `Authorization: Basic` (default user `glances`) or a Bearer JWT, and remembers proven Basic values so it does not re-run PBKDF2 on every call.

## Open Questions

None.
