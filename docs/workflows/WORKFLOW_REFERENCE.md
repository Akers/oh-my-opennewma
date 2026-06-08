# Workflow Runtime Reference

## Overview

The workflow runtime is a YAML-first workflow engine for the oh-my-opennewma plugin. It provides DAG-based execution of multi-step agent workflows with support for agent nodes, approval gates, safety controls, and layered discovery.

## Workflow Roots

Workflows are discovered from three layered roots in priority order (highest wins):

| Root | Path | Priority |
|------|------|----------|
| **Project** | `<project>/.oh-my-agent/workflows/` | Highest |
| **User** | `~/.oh-my-agent/workflows/` | Medium |
| **Bundled** | Plugin defaults | Lowest |

When the same workflow name exists in multiple roots, the project-level version overrides user-level, which overrides bundled.

## Workflow YAML Schema

Every workflow file must conform to this schema:

```yaml
version: 1                          # Required, must be 1
name: my-workflow                   # Required, kebab-case
description: "What this does"       # Optional
max_concurrency: 4                  # Default: 4
max_nodes: 50                       # Default: 50
timeout_ms: 1800000                 # Default: 30 min

metadata:                           # Optional metadata
  indexable: true
  created_by: user
  tmp: false

params:                             # Workflow parameters
  target:
    type: string
    required: true
  verbose:
    type: boolean
    required: false
    default: false

nodes:                              # Required, at least 1
  - id: step-1
    type: agent
    # ... node-specific fields
```

## Index Schema

Each workflow root contains an `index.yaml` for routing:

```yaml
version: 1
updated_at: "2025-01-01T00:00:00Z"
workflows:
  - name: code-review
    file: code-review.yaml
    description: "Automated code review"
    tags: [review, quality]
    triggers:
      slash_commands: [/review]
      phrases: ["review my code"]
    when_to_use: ["When you need a code review"]
    when_not_to_use: ["When doing quick fixes"]
    inputs:
      required: [target]
      optional: [style]
    agent_preferences: [reviewer]
    safety:
      requires_approval: false
      mutates_workspace: false
    enabled: true
```

## Node Types

### Agent Node
Executes an agent with a composed prompt.
```yaml
- id: analyze
  type: agent
  agent: explorer              # Required agent name
  prompt: "Analyze {{params.target}}"
  depends_on: []
  trigger_rule: all_success
  context: fresh               # fresh | shared | persisted
  allowed_tools: [read, grep]
  denied_tools: [write]
  retry:
    max_attempts: 3
    delay_ms: 5000
    timeout_ms: 60000
  output_schema:
    issues: array
```

### Approval Node
Pauses execution for human approval.
```yaml
- id: approve
  type: approval
  depends_on: [analyze]
  prompt: "Review findings ready. Approve to continue."
```

### Script Node
Executes a script (disabled in MVP for safety).
```yaml
- id: check
  type: script
  script: "run-checks.sh"
  depends_on: []
```

### Shell Node
Runs a shell command (not permitted in temporary workflows).
```yaml
- id: build
  type: shell
  command: "npm run build"
  depends_on: []
```

## Trigger Rules

When a node has dependencies, its execution depends on the outcomes:

| Rule | Behavior |
|------|----------|
| `all_success` | All deps must succeed (default) |
| `one_success` | At least one dep must succeed |
| `none_failed_min_one_success` | No dep failed + at least one succeeded |
| `all_done` | All deps reached terminal state |

## Matcher Behavior

The workflow matcher scores user requests against available workflows:

1. **Explicit slash command** → confidence 1.0 (immediate match)
2. **Name mention** → +0.5
3. **Phrase trigger** → +0.4
4. **Tag matching** → +0.2 per tag (max 3)
5. **Use-case matching** → +0.15
6. **When-not-to-use penalty** → -0.2

Results: `single` (one clear winner), `multiple` (needs disambiguation), `none` (no match).

## Temporary Workflow Lifecycle

1. **Creation**: User request triggers a temporary workflow in `tmp/` with `_tmp.yaml` suffix
2. **Validation**: Safety checks for shell nodes, script approvals, duplicate IDs, unknown deps
3. **Execution**: Same DAG runtime as formal workflows
4. **Save**: Explicit user intent converts temporary → formal with atomic index update
5. **Archive**: Original temporary file moved to `tmp/archived/`

## Safety Model

- **Script nodes**: Require approval in temporary workflows
- **Shell nodes**: Not permitted in temporary workflows
- **Max nodes**: Workflow cannot exceed `max_nodes` (default 50)
- **Max concurrency**: Limits parallel execution (default 4)
- **Timeouts**: Workflow-level and node-level timeout enforcement
- **Retries**: Configurable per node with max attempts and delay

## Prompt Composition

Agent node prompts are composed in a fixed order:

1. **Agent native prompt** (managed by host)
2. **Delegation context** (workflow name, node role, upstream status)
3. **Working files guidance** (scope restrictions)
4. **Status report instructions** (progress reporting)
5. **Command prompt** (from `commands/<name>.md`)
6. **Node prompt** (user personalization with `$nodeId.output` and `{{params.name}}` substitution)

## Events

All workflow events are emitted to `.oh-my-opennewma/runs/<session-id>/events.jsonl`:

| Event | When |
|-------|------|
| `workflow_started` | Workflow begins |
| `node_started` | Node execution begins |
| `node_completed` | Node finishes successfully |
| `node_failed` | Node execution fails |
| `approval_requested` | Approval node pauses |
| `workflow_completed` | All nodes complete |
| `workflow_failed` | Critical failure |
| `workflow_saved` | Temporary → formal save |

## Module Structure

```
src/workflow/
├── types.ts          # Shared type definitions
├── schema.ts         # Workflow YAML Zod schemas
├── index-schema.ts   # Index YAML Zod schemas
├── discovery.ts      # Layered workflow discovery
├── matcher.ts        # Request-to-workflow matching
├── temporary.ts      # Temporary workflow creation/validation
├── dag.ts            # DAG execution engine
├── runtime.ts        # Top-level workflow orchestrator
├── agent-adapter.ts  # Agent provider port and registry
├── prompt-composer.ts # Prompt composition engine
├── events.ts         # Event emission
└── save.ts           # Temporary → formal save service
```
