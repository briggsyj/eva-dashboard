# Spec Delta

## MODIFIED Requirements

### Requirement: Machine load panels
The page SHALL chart CPU percent per machine over the recorded history with a 90% limit, show free disk space per machine against a 15% minimum, and show RAM use and network receive and send rates per machine.

#### Scenario: Too few samples
- **WHEN** fewer than two CPU samples exist
- **THEN** the CPU panel reads "WAITING FOR CPU SAMPLES…" in a framed box the size of the chart, so the SYSTEM section keeps its layout

#### Scenario: No Glances anywhere
- **WHEN** no machine has a `glances` address
- **THEN** the CPU panel reads "CPU // NO GLANCES DATA" in the same framed box

#### Scenario: No disk data
- **WHEN** no machine has a disk reading
- **THEN** the disk panel reads "DISK // NO GLANCES DATA"
