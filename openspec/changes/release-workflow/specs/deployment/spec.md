# Spec Delta

## ADDED Requirements

### Requirement: Release workflow
A manually started workflow SHALL cut a release from `main` given a semver version: it SHALL run the same checks and image build as CI, publish the image tags a published release gets, and then create the `v<version>` tag and GitHub Release on that commit. It SHALL refuse a malformed version, an existing tag, or a branch other than `main`.

#### Scenario: Release cut by the workflow
- **WHEN** the owner (or a Claude session) starts the release workflow with version `1.0.0`
- **THEN** `:1.0.0`, `:1.0` and `:latest` are published, and then the GitHub Release `v1.0.0` is created on the same commit

#### Scenario: Checks fail
- **WHEN** a test fails on `main` during the release workflow
- **THEN** no image is published, and no tag or release is created

#### Scenario: Tag exists
- **WHEN** the release workflow is started with a version whose tag already exists
- **THEN** it stops before building anything
