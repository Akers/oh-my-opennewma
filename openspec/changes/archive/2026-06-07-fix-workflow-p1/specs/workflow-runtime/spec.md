## MODIFIED Requirements

### Requirement: hasCriticalFailure SHALL correctly identify all blocked nodes
The `hasCriticalFailure` function SHALL scan all node states and return `true` when any node has failed without remaining retries, or when any pending node has all its dependencies in a terminal failure state (failed/skipped with no alternate path). It SHALL NOT only check for "no pending nodes remaining".

#### Scenario: Failed node detected
- **WHEN** a node has status `failed` with no remaining retries
- **THEN** `hasCriticalFailure` SHALL return `true`

#### Scenario: Blocked node detected
- **WHEN** a node has status `pending` but all its dependencies have status `failed` or `skipped`
- **THEN** `hasCriticalFailure` SHALL return `true`

#### Scenario: All nodes completed
- **WHEN** all nodes have status `completed` or `skipped` (intentionally skipped via trigger rules)
- **THEN** `hasCriticalFailure` SHALL return `false`

### Requirement: Retry mechanism SHALL use exponential backoff with jitter
The node retry mechanism SHALL implement exponential backoff with configurable base delay and random jitter. Each retry SHALL have a timeout. The retry count SHALL be accurately tracked across attempts.

#### Scenario: Exponential backoff timing
- **WHEN** a node fails and retry is configured with `max_attempts: 3` and `delay_ms: 1000`
- **THEN** the first retry SHALL wait approximately 1000ms, the second approximately 2000ms, and the third approximately 4000ms, each with ±50% random jitter

#### Scenario: Retry count accuracy
- **WHEN** a node is retried after failure
- **THEN** the `attempts` counter SHALL increment on each retry, not reset to 1

#### Scenario: Retry timeout
- **WHEN** a single node execution exceeds its timeout duration
- **THEN** the execution SHALL be cancelled and counted as a failed attempt

### Requirement: Temporary workflow validation SHALL detect cycles
The `validateTemporaryWorkflow` function SHALL perform true cycle detection using DFS-based topological sorting. It SHALL NOT merely check reference completeness.

#### Scenario: Simple cycle detected
- **WHEN** a workflow contains nodes A→B→C→A (circular dependency)
- **THEN** validation SHALL fail with a clear error message identifying the cycle

#### Scenario: Self-loop detected
- **WHEN** a node depends on itself
- **THEN** validation SHALL fail with a clear error message

#### Scenario: Acyclic workflow passes
- **WHEN** a workflow has no cycles (valid DAG)
- **THEN** cycle detection SHALL pass

### Requirement: Workflow save SHALL be atomic
The save service SHALL write both the formal workflow file and the updated index atomically. Each file SHALL use the tmp+rename pattern. If index update fails after formal file is written, the system SHALL leave the formal file in place (it is a valid standalone workflow).

#### Scenario: Formal file atomic write
- **WHEN** saving a temporary workflow to a formal location
- **THEN** the formal file SHALL be written to a `.tmp` path first and then renamed to the target path

#### Scenario: Index update follows formal write
- **WHEN** the formal file is successfully saved
- **THEN** the index SHALL be updated by reading, modifying, writing to `.tmp`, and renaming to the target path

### Requirement: Index file SHALL be written in YAML format
The `index.yaml` file SHALL be written in YAML format, not JSON. The system SHALL format the index entries as valid YAML with proper structure.

#### Scenario: Index file is valid YAML
- **WHEN** the index is written or updated
- **THEN** the resulting file SHALL be parseable as YAML and contain the same structure as the in-memory `WorkflowIndex`
