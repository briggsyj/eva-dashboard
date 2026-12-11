# Agents

This project uses [OpenSpec](https://github.com/Fission-AI/OpenSpec) for spec-driven development. Agree on a change in a spec before writing the code.

## Workflow

1. **Explore** (optional): `/openspec-explore` to think through an idea before committing to it.
2. **Propose**: `/openspec-propose "what and why"` creates `openspec/changes/<change>/` with a proposal, spec deltas, a design and tasks. Stop and get the proposal approved before writing code.
3. **Apply**: `/openspec-apply-change` works through the change's tasks, ticking them off as they are done. If the plan turns out wrong, update it with `/openspec-update-change` rather than drifting from it.
4. **Archive**: once the change has shipped and been checked, `/openspec-archive-change` merges its spec deltas into `openspec/specs/` and moves the change to `openspec/changes/archive/`.

Run `npx openspec validate --all` before finishing a change, and `npx openspec list` to see changes in progress.

## When to use it

- Use it for anything that changes behaviour, data sources, configuration (`services.yaml`), the API routes or the dashboard's layout.
- Skip it for typo fixes, dependency bumps, formatting and other changes that leave behaviour as it is.

## Where things are

- `openspec/specs/`: how the app behaves now (the source of truth).
- `openspec/changes/`: proposed and in-progress changes; `archive/` holds finished ones.
- `openspec/config.yaml`: project constraints every proposal must respect (LAN-only, Kuma public endpoints only, React Router v7, EVA-UI, and so on). Read it before proposing.

## Checks

- `npm run typecheck` must pass, and `npm test` too once tests exist (there are none yet, so it currently reports no test files).
- For UI changes, run the app against the mock (`npm run mock:kuma`, then `npm run dev` with `KUMA_URL=http://127.0.0.1:3399`) and look at it.
