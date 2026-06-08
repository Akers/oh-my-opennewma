## Context

Phase 1 establishes the `oh-my-opennewma` plugin foundation, codegraph dependency checks, bilingual Agents, and project-level run tracking. Phase 2 builds on that foundation by introducing reusable workflow orchestration for complex tasks that benefit from explicit plans, Agent dispatch, approvals, scripts, event capture, and repeatable execution.

The design follows `docs/designs/lightweight-dynamic-workflow-engine.md`: workflow definitions are YAML-first, runtime execution is DAG-based, and host-specific Agent execution is isolated behind an adapter.

## Goals / Non-Goals

**Goals:**

- Load and validate reusable workflow YAML definitions.
- Discover workflows from bundled, user-level, and project-level roots with predictable override priority.
- Match user tasks to workflows through explicit and inferred signals.
- Create temporary workflows for one-off complex tasks and save approved temporary workflows as formal workflows.
- Execute workflows as DAGs with `agent`, `approval`, and `script` nodes.
- Emit workflow events into the run tracking event stream.

**Non-Goals:**

- Implement Phase 3 dashboard, daily reports, scheduler, or metric aggregation.
- Implement Phase 4 persistent memory, user profile, skill extraction, or workflow promotion beyond saving a temporary workflow as formal.
- Replace OpenCode's Agent runtime or require workflows to know provider internals.

## Decisions

### Decision 1: Use YAML as the workflow source of truth

Workflow YAML is easier to inspect, validate, version, and save than free-form prompt history or scripts. YAML also lets future dashboard/reporting tools reason about nodes, dependencies, and mutation declarations.

Alternatives considered:

- Script-first workflows. Scripts are flexible but harder to audit and constrain.
- Prompt-only workflows. Prompt-only routing is easy to start but fragile for long-running multi-Agent work.

### Decision 2: Keep provider execution behind an Agent adapter

Workflow nodes declare an Agent name and node contract, while the Agent adapter resolves that name to the host implementation and composes prompts in a stable order. This keeps workflow definitions portable across host capabilities.

Alternatives considered:

- Embed OpenCode implementation details directly in workflow files. This is simpler at first but blocks future host support and makes workflow files harder to reuse.

### Decision 3: Treat temporary workflows as untrusted until validated

Temporary workflows are useful when no reusable workflow matches, but they may be generated from incomplete task context. The runtime validates them, keeps them out of the formal index, and requires explicit save intent before promotion.

Alternatives considered:

- Automatically index all generated workflows. This would clutter the workflow catalog and preserve weak one-off plans.

### Decision 4: Use run tracking as the event sink

Workflow events append to the existing `.oh-my-opennewma/runs/<session-id>/events.jsonl` stream. This creates one evidence trail for Phase 3 observability instead of a separate workflow-only log.

Alternatives considered:

- Separate workflow event storage. This isolates the runtime but makes later project dashboards reconcile multiple sources.

## Risks / Trade-offs

- [Risk] YAML schemas become too broad. -> Mitigation: ship a minimal node set first and version schema additions.
- [Risk] Script nodes can mutate unsafe files. -> Mitigation: require mutation declarations, workspace checks, and approvals for risky scripts.
- [Risk] Parallel node execution causes write conflicts. -> Mitigation: enforce declared write scopes and max concurrency before running ready nodes.
- [Risk] Temporary workflows become low-quality reusable workflows. -> Mitigation: require explicit save and optimize from execution evidence before indexing.

## Migration Plan

1. Add workflow schema and index schema.
2. Add layered workflow discovery and index loading.
3. Add matcher and orchestrator routing context.
4. Add temporary workflow creation and save flow.
5. Add DAG runtime for `agent`, `approval`, and `script` nodes.
6. Add Agent adapter integration and workflow event emission.
7. Add docs and tests for workflow loading, matching, execution, safety, and events.

## Open Questions

- Exact built-in workflow pack contents can be decided during implementation as long as the runtime supports the specified discovery and execution behavior.
