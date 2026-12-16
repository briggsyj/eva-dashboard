# Tasks

## 1. Community files

- [ ] 1.1 Add `CONTRIBUTING.md` (OpenSpec workflow, checks, PR expectations, link to `docs/development.md`); verify links resolve
- [ ] 1.2 Add `SECURITY.md` with the no-login warning and the private reporting route that is enabled at merge time; verify the route against the repository setting
- [ ] 1.3 Add `.github/ISSUE_TEMPLATE/bug_report.yml`, `feature_request.yml`, `config.yml` and `.github/pull_request_template.md`; verify the YAML parses

## 2. Docs and README

- [ ] 2.1 Move development, mock, checks, CI, image tags and releasing from the README to `docs/development.md`; verify every command still appears there
- [ ] 2.2 Add `docs/configuration.md` with the full environment table and `services.yaml` field reference; verify every variable in `app/` (`process.env.*`) is listed
- [ ] 2.3 Rewrite `README.md` in the order in design.md, with four badges and the Evangelion UI credit last; verify with `grep -nE 'NUC|DS420|Synology'` that only the NAS example remains, and that all relative links exist
- [ ] 2.4 Update `THIRD_PARTY_NOTICES.md` to name and link Evangelion UI (https://www.ff.bio/ui/evangelion)

## 3. Archive finished changes

- [ ] 3.1 Make the `initial-release` spec deltas host-neutral and tick `release-workflow` 1.4 (v1.1.0 cut by the Release workflow)
- [ ] 3.2 Archive `initial-release`, `homelab-icon-sets` and `release-workflow`; verify `npx openspec validate --all --strict` passes and `openspec/specs/` has `deployment` and `setup-check`

## 4. Checks

- [ ] 4.1 Run `npm run typecheck` and `npm test`; both pass
- [ ] 4.2 Render the README on GitHub (branch view) and check the screenshot, badges and credit show
