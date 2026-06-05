## Why

`oh-my-opennewma` needs reusable, observable workflow orchestration after the MVP foundation exists because complex coding tasks should not rely on ad-hoc prompt memory alone. A lightweight YAML workflow runtime gives the plugin a controlled way to match, execute, save, and observe repeatable multi-Agent processes.

## What Changes

- Add a YAML-first workflow runtime for reusable workflows.
- Add layered workflow discovery across bundled, user-level, and project-level workflow roots.
- Add workflow matching based on explicit names, triggers, tags, use cases, task intent, and required capabilities.
- Add temporary workflow creation for one-off complex tasks and saving temporary workflows as formal reusable workflows.
- Add DAG execution with at least `agent`, `approval`, and `script` nodes.
- Add Agent adapter boundaries so workflow files remain host-agnostic and OpenCode-specific execution stays behind an adapter.
- Add workflow events that integrate with `.oh-my-opennewma/runs/<session-id>/` tracking.

## Capabilities

### New Capabilities

- `workflow-runtime`: Phase 2 requirements for the lightweight YAML workflow engine, workflow matching, temporary/formal workflow lifecycle, DAG execution, Agent adapters, and workflow event integration.

### Modified Capabilities

- None.

## Impact

- Affected areas include workflow schema, workflow loader, workflow index, matcher, runtime executor, Agent adapter, prompt composition, run tracking events, configuration namespaces, documentation, and tests.
- This change depends conceptually on the Phase 1 plugin foundation and project-level run tracking from `define-oh-my-opennewma-blueprint`.
- Safety impact: workflow execution must validate YAML, enforce concurrency and mutation limits, require approval for risky nodes, and produce auditable events.
