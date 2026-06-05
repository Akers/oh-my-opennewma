## 1. Workflow Schema And Discovery

- [ ] 1.1 Add workflow YAML schema validation for metadata, triggers, params, nodes, dependencies, safety limits, and outputs.
- [ ] 1.2 Add workflow index schema validation for names, tags, triggers, use cases, required capabilities, and Agent preferences.
- [ ] 1.3 Implement layered workflow discovery for bundled, user-level, and project-level workflow roots.
- [ ] 1.4 Implement project-over-user-over-bundled override behavior for duplicate workflow names.
- [ ] 1.5 Add tests for valid workflow loading, invalid field-path errors, disabled workflows, missing index warnings, and layered overrides.

## 2. Matching And Temporary Workflows

- [ ] 2.1 Implement workflow matcher scoring for explicit names, command-style triggers, tags, use cases, task intent, and required capabilities.
- [ ] 2.2 Implement single-match, multi-match, and no-match routing results with confidence and reason strings.
- [ ] 2.3 Implement temporary workflow creation outside the formal workflow index.
- [ ] 2.4 Implement temporary workflow validation for unsafe paths, unsupported nodes, and mutation settings.
- [ ] 2.5 Add tests for confident match, multiple close matches, no match, temporary workflow creation, and unsafe temporary workflow rejection.

## 3. Workflow Runtime

- [ ] 3.1 Implement DAG readiness calculation using node IDs and `depends_on`.
- [ ] 3.2 Implement execution for `agent` nodes through the Agent adapter.
- [ ] 3.3 Implement execution for `approval` nodes with pause, approve, reject, and modify outcomes.
- [ ] 3.4 Implement execution for permitted `script` nodes with output, exit status, and error capture.
- [ ] 3.5 Implement max concurrency, write-scope conflict checks, retries, timeouts, and trigger-rule failure behavior.
- [ ] 3.6 Add tests for topological execution, parallel ready nodes, dependency failure, retry, timeout, and script safety behavior.

## 4. Agent Adapter And Prompt Composition

- [ ] 4.1 Implement Agent name resolution through the OpenCode Agent adapter.
- [ ] 4.2 Implement stable workflow/node prompt composition with workflow context, node input, upstream output, command text, and output expectations.
- [ ] 4.3 Implement strict capability fallback or fail-fast behavior for unresolved Agents.
- [ ] 4.4 Add tests for Agent resolution, unresolved Agent handling, prompt composition order, and structured node result mapping.

## 5. Workflow Saving And Events

- [ ] 5.1 Implement saving a temporary workflow as a formal workflow only after explicit user intent.
- [ ] 5.2 Implement formal workflow file write, index update, and temporary source preservation or archive.
- [ ] 5.3 Emit workflow events for workflow start, node start, node completion, node failure, approval requested, workflow saved, workflow completed, workflow failed, and workflow cancelled.
- [ ] 5.4 Integrate workflow events with `.oh-my-opennewma/runs/<session-id>/events.jsonl` and run summary updates.
- [ ] 5.5 Add tests for save flow, multiple temporary save candidates, event emission, run tracking integration, and workflow failure updates.

## 6. Documentation And Verification

- [ ] 6.1 Document workflow roots, YAML schema, index schema, node types, matcher behavior, temporary workflow lifecycle, and safety model.
- [ ] 6.2 Add example workflows covering agent, approval, script, and parallel dependency patterns.
- [ ] 6.3 Run typecheck, unit tests, workflow schema tests, and integration smoke tests for workflow execution.
- [ ] 6.4 Verify workflow events are visible in run tracking files.
