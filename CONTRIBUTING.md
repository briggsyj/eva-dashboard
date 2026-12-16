# Contributing

Thanks for helping. Bug reports, ideas and pull requests are all welcome.

## Issues

- **Bugs:** use the bug report form. Include the image tag, what you expected, and the output of `docker compose exec dashboard npm run check:kuma`. Remove your own addresses and host names from anything you paste.
- **Ideas:** use the feature request form and describe the problem before the solution.
- **Security problems:** don't open a public issue; see [SECURITY.md](SECURITY.md).

## Scope

eva-dashboard stays small on purpose. Proposals should fit these limits:

- It runs on a home network with no login; it is not hardened for the internet.
- Status comes only from Uptime Kuma's public status-page endpoints, read only.
- Machine metrics come only from the Glances REST API.
- Docs, examples and code assume no particular host, vendor or number of machines.

## Changes are specified first

The project uses [OpenSpec](https://github.com/Fission-AI/OpenSpec). Anything that changes behaviour, configuration (`services.yaml`, environment variables), the API routes or the layout starts as a change proposal under `openspec/changes/<name>/` (proposal, spec deltas, design, tasks). Agree on it in the pull request before writing the code. Typo fixes, dependency bumps and formatting don't need one.

`openspec/specs/` describes how the app behaves now. [AGENTS.md](AGENTS.md) has the workflow commands.

## Pull requests

1. Set up and run the app against the mock: see [docs/development.md](docs/development.md).
2. Keep each pull request to one change.
3. Before pushing, run:

   ```bash
   npm run typecheck
   npm test
   npx openspec validate --all --strict
   ```

4. For UI changes, include a screenshot taken against the mock.

CI runs the same checks and builds the image on every pull request.

By contributing you agree that your work is released under the project's [GPL-3.0-or-later](LICENSE) license.
