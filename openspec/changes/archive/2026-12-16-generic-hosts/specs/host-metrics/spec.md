# Spec Delta

## MODIFIED Requirements

### Requirement: Readings
For each machine the server SHALL report CPU percent and memory percent, the used percent of the configured disk mount point, and receive and send rates in megabits per second. Any value Glances does not supply SHALL be reported as missing, not as an error.

#### Scenario: Disk mount not found
- **WHEN** the machine's `disk` is `/mnt/data` but Glances lists no such mount point
- **THEN** disk usage is reported as missing while CPU, memory and network are still reported

## REMOVED Requirements

### Requirement: Per-machine failure
**Reason**: Its scenario named the owner's own machines; replaced by "Per-machine Glances failure" with the same rule.
**Migration**: None.

## ADDED Requirements

### Requirement: Per-machine Glances failure
When a machine's Glances cannot be read, that machine SHALL be reported with no metrics and the error, and the other machines SHALL be unaffected. Each request SHALL time out after 4 seconds.

#### Scenario: One machine's Glances down
- **WHEN** the Glances of `storage` refuses connections and that of `server-1` answers
- **THEN** `server-1` has readings and `storage` has no metrics and an error
