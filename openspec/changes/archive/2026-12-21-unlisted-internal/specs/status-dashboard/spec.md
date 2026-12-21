# Spec Delta

## MODIFIED Requirements

### Requirement: Internal services hidden
For anyone who is not logged in as admin, the server SHALL leave internal services, their status monitors and groups that become empty out of the page, `/api/status` and the 3D scenes, so status counts cover only what is shown. When UNLISTED is internal, the server SHALL also leave out every monitor that would appear under UNLISTED. Admins see them, with an INTERNAL tag on groups that are entirely internal, UNLISTED included.

#### Scenario: Visitor
- **WHEN** a visitor loads the page
- **THEN** no internal tile, group or monitor appears in the page or its data

#### Scenario: Admin
- **WHEN** the admin loads the page
- **THEN** internal tiles appear and fully internal groups carry an INTERNAL tag

#### Scenario: Unlisted internal
- **WHEN** `internal_groups: [Unlisted]` and a visitor loads the page
- **THEN** no UNLISTED group or its monitors appear in the page or its data, while the admin sees UNLISTED with an INTERNAL tag
