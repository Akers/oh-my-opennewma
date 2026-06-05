## ADDED Requirements

### Requirement: Workflow runtime shall use YAML workflow definitions
The Phase 2 workflow runtime SHALL use YAML files as the source of truth for reusable workflows. A workflow definition SHALL include identity metadata, trigger/matching metadata, optional parameters, node definitions, dependency relationships, safety limits, and output expectations.

#### Scenario: Valid workflow is loaded
- **WHEN** the runtime loads a workflow YAML file with required metadata and nodes
- **THEN** the workflow is available for matching and execution

#### Scenario: Invalid workflow is rejected
- **WHEN** the runtime loads a workflow YAML file that violates the workflow schema
- **THEN** the runtime rejects the workflow and reports the invalid field path

### Requirement: Workflow discovery shall support layered roots
The Phase 2 runtime SHALL discover workflows from bundled plugin workflows, user-level workflows, and project-level workflows. Project-level workflows SHALL be able to override user-level or bundled workflows with the same workflow name.

#### Scenario: Same workflow exists in multiple roots
- **WHEN** bundled, user-level, and project-level workflow roots contain the same workflow name
- **THEN** the project-level workflow is selected as the active definition

#### Scenario: Workflow index is missing
- **WHEN** a workflow root exists without an index file
- **THEN** the runtime warns about the missing index and continues loading other valid roots

### Requirement: Workflow index shall advertise reusable workflows
The Phase 2 runtime SHALL maintain or read an index that lists workflow names, descriptions, triggers, tags, use cases, required capabilities, and Agent preferences so the orchestrator can route complex work intentionally.

#### Scenario: Index is injected into routing context
- **WHEN** the orchestrator prepares to route a complex task
- **THEN** it receives a concise index of available workflows and their matching signals

#### Scenario: Workflow is disabled
- **WHEN** a workflow is marked disabled in the index or configuration
- **THEN** the workflow is excluded from matching and routing

### Requirement: Workflow matcher shall route by explicit and inferred signals
The Phase 2 matcher SHALL evaluate explicit workflow names, command-style triggers, tags, use cases, task intent, and required capabilities. It SHALL return no match, a single match, or multiple close matches with confidence and reasons.

#### Scenario: Single confident match
- **WHEN** exactly one workflow strongly matches the user request
- **THEN** the orchestrator can invoke that workflow without asking the user to choose

#### Scenario: Multiple close matches
- **WHEN** multiple workflows match with similar confidence
- **THEN** the orchestrator asks the user to choose before invoking a workflow

#### Scenario: No reusable workflow matches
- **WHEN** no existing workflow matches the task
- **THEN** the orchestrator may create a temporary workflow for the current task instead of free-forming a long process

### Requirement: Temporary workflows shall be created outside the formal index
The Phase 2 runtime SHALL support temporary workflow files for one-off complex tasks. Temporary workflows SHALL live under a temporary workflow directory, SHALL NOT appear in the formal workflow index by default, and SHALL use kebab-case names with a `_tmp` suffix.

#### Scenario: Temporary workflow is created
- **WHEN** no reusable workflow matches and the orchestrator creates a task-specific workflow
- **THEN** the temporary workflow is written outside the formal index and can be executed for the current task

#### Scenario: Temporary workflow has unsafe content
- **WHEN** a temporary workflow contains unsafe paths, unsupported node types, or disallowed mutation settings
- **THEN** the runtime rejects it or requires explicit user approval before execution

### Requirement: Temporary workflows shall be saveable as formal workflows
The Phase 2 runtime SHALL support saving a temporary workflow as a formal reusable workflow when the user explicitly asks to save or reuse it. Saving SHALL optimize the workflow from execution evidence, write a formal workflow file, update the index, and preserve or archive the temporary source.

#### Scenario: User saves temporary workflow
- **WHEN** the user asks to save a temporary workflow
- **THEN** the runtime writes a formal workflow file, updates the workflow index, and records a workflow-saved event

#### Scenario: Multiple temporary workflows are save candidates
- **WHEN** more than one temporary workflow exists in the current context
- **THEN** the runtime asks the user which temporary workflow to save

### Requirement: Workflow nodes shall support agent, approval, and script execution
The Phase 2 runtime SHALL support at least `agent`, `approval`, and `script` node types. Each node SHALL have an ID, dependencies, input context, output expectations, retry behavior where applicable, and a clear mutation declaration.

#### Scenario: Agent node executes
- **WHEN** an `agent` node becomes ready
- **THEN** the runtime delegates the node prompt to the resolved Agent through the Agent adapter

#### Scenario: Approval node executes
- **WHEN** an `approval` node becomes ready
- **THEN** the runtime pauses the workflow until the user approves, rejects, or modifies the requested action

#### Scenario: Script node executes
- **WHEN** a `script` node becomes ready and is permitted by workflow safety settings
- **THEN** the runtime executes the script and records its output, exit status, and errors

### Requirement: DAG execution shall respect dependencies and safety limits
The Phase 2 runtime SHALL execute workflows as dependency graphs. It SHALL run ready nodes in topological order, respect `depends_on`, enforce maximum concurrency, apply retry and timeout rules, and stop or degrade according to trigger rules when nodes fail.

#### Scenario: Independent nodes are ready
- **WHEN** multiple nodes have all dependencies satisfied and do not conflict by declared write scope
- **THEN** the runtime may execute them concurrently up to the workflow maximum concurrency

#### Scenario: Required dependency fails
- **WHEN** a node dependency fails and the downstream trigger rule requires success
- **THEN** the downstream node does not run and the workflow records a failure path

### Requirement: Agent adapter shall isolate host-specific execution
The Phase 2 runtime SHALL resolve workflow Agent names through an Agent adapter rather than hard-coding provider internals in workflow files. The adapter SHALL map Agent names to OpenCode Agent definitions, compose node prompts in a stable order, pass allowed tools and context, and return structured node results.

#### Scenario: Agent name resolves
- **WHEN** a workflow node references an Agent available in the host adapter
- **THEN** the adapter delegates to that Agent with the composed workflow/node prompt

#### Scenario: Agent name cannot resolve
- **WHEN** a workflow node references an unavailable Agent
- **THEN** the runtime fails fast or falls back according to workflow `strict_capabilities` settings

### Requirement: Workflow events shall integrate with run tracking
The Phase 2 runtime SHALL emit structured workflow events to the Phase 1 run tracking model. Events SHALL include workflow start, node start, node completion, node failure, approval requested, workflow saved, workflow completed, workflow failed, and workflow cancelled.

#### Scenario: Workflow starts
- **WHEN** a workflow run begins
- **THEN** the runtime appends a workflow-started event with run ID, workflow name, workflow file, and timestamp

#### Scenario: Node completes
- **WHEN** a workflow node completes
- **THEN** the runtime appends a node completion event with node ID, Agent or executor identity, output summary, duration, and status

#### Scenario: Workflow fails
- **WHEN** a workflow cannot complete
- **THEN** the runtime appends a workflow-failed event and updates the parent run summary
