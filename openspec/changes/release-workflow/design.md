# Design

## Context

`ci.yml` runs checks, builds and smoke-tests the image, and on a `release: published` event publishes `:<version>`, `:<major>.<minor>`, `:latest` and `:sha-<short>`. Events caused by `GITHUB_TOKEN` (such as a release it creates) do not start other workflows.

## Decisions

### Reuse ci.yml through `workflow_call`
`ci.yml` gains `workflow_call` inputs `release_tag` and `prerelease`. Its image tags use `type=semver,value=<release_tag or event release tag>`, so the same rules cover both a hand-published release and the workflow. Concurrency groups include the tag, so a release run is not cancelled by a push to `main`.

### Image first, release second
The release workflow: `prepare` (on `main` only; version matches semver; tag absent) → `ci` (checks, smoke test, publish image tags) → `publish` (create tag and release on the same commit with `gh release create`). If checks fail, nothing is tagged or released, which keeps the "Checked before publishing" requirement.

### Notes
`notes` input if given, else `--generate-notes`.

## Open Questions

- Whether to also offer a changelog file in the repo as the notes source.
