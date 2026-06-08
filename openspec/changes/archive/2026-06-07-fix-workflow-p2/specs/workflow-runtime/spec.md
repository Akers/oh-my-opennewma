## MODIFIED Requirements

### Requirement: Workflow execution SHALL enforce global timeout
The `executeWorkflow` function SHALL enforce a global timeout based on the workflow's `timeout_ms` parameter. When the timeout is reached, the workflow SHALL be terminated and marked as failed.

#### Scenario: Workflow times out
- **WHEN** a workflow has `timeout_ms: 5000` and execution exceeds 5 seconds
- **THEN** the workflow SHALL be terminated, all running nodes SHALL be cancelled, and the workflow status SHALL be `failed`

#### Scenario: Default timeout applied
- **WHEN** a workflow does not specify `timeout_ms`
- **THEN** a default timeout of 300000ms (5 minutes) SHALL be applied

#### Scenario: Workflow completes before timeout
- **WHEN** a workflow completes within its `timeout_ms`
- **THEN** the timeout SHALL be cleared and the workflow result SHALL be returned normally

### Requirement: detectTarget SHALL use precise matching
The `detectTarget` function in the matcher SHALL use word-boundary matching instead of substring `in` operator to reduce false positive matches.

#### Scenario: Word boundary matching
- **WHEN** analyzing a prompt containing "information" and a keyword is "inform"
- **THEN** the matcher SHALL NOT match "inform" within "information"

#### Scenario: Exact keyword match
- **WHEN** analyzing a prompt containing "fix the bug" and a keyword is "fix"
- **THEN** the matcher SHALL match "fix"

### Requirement: Slash command match SHALL evaluate when_not_to_use penalties
When a slash command matches a workflow, the matcher SHALL continue to evaluate `when_not_to_use` conditions and apply score penalties before returning the match result.

#### Scenario: Slash command with when_not_to_use penalty
- **WHEN** a prompt starts with `/review` but also matches a `when_not_to_use` condition
- **THEN** the final score SHALL be the slash command base score minus the penalty

#### Scenario: Slash command without penalty
- **WHEN** a prompt starts with `/review` and does not match any `when_not_to_use` condition
- **THEN** the final score SHALL be the slash command base score (1.0)

### Requirement: Prompt composition SHALL escape structural delimiters
When composing agent prompts with upstream node outputs, the system SHALL escape structural delimiter patterns that could be used to forge section boundaries.

#### Scenario: Forged section delimiter in output
- **WHEN** an upstream node output contains `---SECTION---` or similar structural markers
- **THEN** the prompt composer SHALL escape or neutralize those markers so they cannot break the prompt structure

#### Scenario: Normal content preserved
- **WHEN** an upstream node output contains regular text and markdown
- **THEN** the prompt composer SHALL preserve the content unchanged

### Requirement: Event emitters SHALL cover all declared event types
Every event type declared in `WorkflowEventType` SHALL have a corresponding emit function. The system SHALL provide emit functions for `workflow_cancelled`, `node_skipped`, and `approval_received` events.

#### Scenario: workflow_cancelled event
- **WHEN** a workflow is cancelled (e.g., by timeout or user action)
- **THEN** `emitWorkflowCancelled` SHALL write a `workflow_cancelled` event to the tracking log

#### Scenario: node_skipped event
- **WHEN** a node is skipped due to trigger rules or dependency failure
- **THEN** `emitNodeSkipped` SHALL write a `node_skipped` event to the tracking log

#### Scenario: approval_received event
- **WHEN** an approval response is received from the user
- **THEN** `emitApprovalReceived` SHALL write an `approval_received` event to the tracking log
