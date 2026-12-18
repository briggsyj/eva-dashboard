# Spec Delta

## ADDED Requirements

### Requirement: Admin login
When `ADMIN_PASSWORD` is set, the top bar SHALL show a log-in button. The admin (`ADMIN_USER`, default `admin`) logs in with that user and password and stays signed in for 30 days through a signed, HTTP-only cookie; changing the password signs everyone out. Logged in, the bar shows ADMIN and a log-out button. Repeated failed attempts SHALL be throttled.

#### Scenario: Wrong password
- **WHEN** the password is wrong
- **THEN** the admin stays logged out and sees an error

#### Scenario: No password configured
- **WHEN** `ADMIN_PASSWORD` is unset
- **THEN** there is no log-in button and every service is shown

### Requirement: Internal services hidden
For anyone who is not logged in as admin, the server SHALL leave internal services, their status monitors and groups that become empty out of the page, `/api/status` and the 3D scenes, so status counts cover only what is shown. Admins see them, with an INTERNAL tag on groups that are entirely internal.

#### Scenario: Visitor
- **WHEN** a visitor loads the page
- **THEN** no internal tile, group or monitor appears in the page or its data

#### Scenario: Admin
- **WHEN** the admin loads the page
- **THEN** internal tiles appear and fully internal groups carry an INTERNAL tag
