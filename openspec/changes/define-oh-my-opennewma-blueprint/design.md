## Context

`oh-my-opennewma` is planned as a localized fork of `oh-my-opencode-slim` v2.0.0-beta.13. The repository currently contains requirements, methodology documents, agent role designs, a lightweight workflow engine design, and the omo-slim reference implementation under `docs/examples/oh-my-opencode-slim`; it does not yet contain the forked product implementation.

The raw requirements cover more than one implementation milestone. To keep the first change useful, this design treats the change as a full product blueprint with a first-phase MVP task list. The design follows the project's own methodology: investigate the existing system, reuse proven omo-slim patterns, focus on the main contradiction in each phase, and make acceptance observable.

## Goals / Non-Goals

**Goals:**

- Define `oh-my-opennewma` as an OpenCode plugin fork that reuses omo-slim's TypeScript/Bun plugin architecture and extension seams.
- Establish the full phased roadmap from MVP foundation through workflow runtime, observability/dashboard, scheduler-backed reviews, and cross-project learning.
- Identify Phase 2-4 follow-up changes without moving those phases into the MVP task list.
- Define first-phase MVP runtime behavior: new product/config naming, codegraph dependency checks, bilingual Agent definitions, and project-level run tracking.
- Define configuration, data, error handling, and testing contracts clearly enough for implementation planning.
- Preserve Chinese-first localization and methodology principles while keeping runtime prompts and UI maintainable and not over-politicized.

**Non-Goals:**

- Implement the plugin in this proposal.
- Implement a full YAML workflow runtime in the MVP.
- Implement dashboard, daily review execution, scheduler integration, cross-project review, user profiling, or automatic skill/workflow extraction in the MVP.
- Read, merge, or support omo-slim legacy configuration at runtime.
- Rebuild codegraph or implement a deep codegraph indexer inside the plugin during the MVP.

## Decisions

### Decision 1: Use a single product blueprint capability with MVP-only tasks

This change defines one capability, `opennewma-blueprint`, rather than implementing every future stage in one change. The raw requirements are tightly coupled at the product level, and this first change establishes the overall product contract and first implementation boundary.

Alternatives considered:

- Multiple capability specs for agents, codegraph, tracking, workflow, dashboard, and scheduler in this same change. This gives fine-grained contracts but makes the MVP task list inconsistent with future-stage requirements.
- Only an MVP spec. This is easier to implement, but it loses the full roadmap the user explicitly requested.

### Decision 2: Treat omo-slim as the implementation baseline

The fork should preserve omo-slim's module boundaries where practical: package/CLI entrypoints, config schema and loader, agent factories, prompts/skills, hooks, tools, docs, and tests. New behavior should attach to those seams instead of inventing a separate framework.

Alternatives considered:

- Build a new plugin architecture from scratch. This would give maximum freedom but contradicts the fork requirement and adds unnecessary risk.
- Copy only docs/prompts and leave runtime unchanged. This would be too shallow to support codegraph checks and run tracking.

### Decision 3: Make `oh-my-opennewma` the only runtime configuration brand

The MVP will only read the new configuration brand. If legacy omo-slim configuration is detected, runtime should warn with migration guidance but must not load or merge it.

Alternatives considered:

- Backward-compatible dual-read. This is friendlier for migration but increases ambiguity and test matrix size.
- Long-term dual-brand support. This would undermine the fork's clean product identity.

### Decision 4: Keep internal Agent IDs compatible and localize definitions

Internal Agent IDs remain omo-slim-compatible (`orchestrator`, `explorer`, `librarian`, `fixer`, `designer`, `council`, `observer`, and related built-ins/custom agents). Agent definition assets provide `zh-CN` and `en` variants, and a startup-time `language` setting selects which variant is loaded. Hot switching is out of scope.

Alternatives considered:

- Rename internal IDs to localized names. This makes the product more distinct but breaks established OpenCode invocation patterns and increases migration cost.
- Chinese-only MVP. This is faster but violates the bilingual definition requirement.

### Decision 5: Require external codegraph and self-check at startup

The MVP replaces codemap-facing documentation, prompt text, and skill entrypoints with codegraph-facing guidance. codegraph is a required external dependency, not a rewritten internal indexer. Startup checks must detect whether codegraph is available and warn with install/initialization guidance when it is not.

Alternatives considered:

- Deeply embed codegraph as an internal tool in the MVP. This would be more seamless but significantly widens scope.
- Only rename codemap to codegraph in text. This would be too superficial and would not help users diagnose missing dependency setup.

### Decision 6: Use project-local run tracking as the observability seed

The MVP writes project-local tracking data under `.oh-my-opennewma/runs/<session-id>/`. At minimum, `run.json` stores session status and summary data, and `events.jsonl` stores append-only plan, delegation, scheduling, Agent status, error, and retry events. Later workflow, dashboard, daily report, and learning features build on this event model.

Alternatives considered:

- Markdown-only progress files. Easier to read, but harder to power dashboards and reports.
- Full metric model in the MVP. Better future coverage, but too large for the first phase.

### Decision 7: Keep workflow runtime as a second-phase core capability

The full blueprint includes YAML DAG workflows, temporary/formal workflow files, matcher, event integration, and Agent adapter boundaries. MVP only reserves configuration namespaces, directories, and run-tracking event types that can support workflow events later.

Alternatives considered:

- Implement minimal YAML DAG runtime in MVP. This is attractive but competes with the plugin foundation, codegraph, bilingual Agent, and tracking work.
- Leave workflows as documentation only. This would understate the product direction.

## Risks / Trade-offs

- [Risk] A single broad capability spec can become vague. -> Mitigation: keep MVP requirements concrete and express future stages as roadmap/contract requirements, not immediate runtime implementation promises.
- [Risk] No legacy configuration support may surprise omo-slim users. -> Mitigation: document the breaking change and provide migration guidance without runtime dual-read complexity.
- [Risk] codegraph availability varies by user machine. -> Mitigation: provide explicit installation instructions and startup diagnostics that explain missing command, failed version/help probe, and uninitialized project index separately.
- [Risk] Run tracking writes can fail on restricted filesystems. -> Mitigation: warn without blocking core Agent collaboration, preserve in-memory summary for final messaging, and avoid partial JSON writes.
- [Risk] Future dashboard/reporting needs may outgrow the MVP event schema. -> Mitigation: keep events append-only, versioned, and extensible.

## Migration Plan

1. Create the forked plugin skeleton from the omo-slim reference implementation, updating package, CLI, schema, docs, and brand strings to `oh-my-opennewma`.
2. Replace configuration discovery with the new `oh-my-opennewma` configuration only; add warning-only detection for legacy omo-slim config.
3. Add bilingual Agent definition loading and update docs/examples for `language`.
4. Replace codemap-facing docs, prompts, and skill entrypoints with codegraph guidance; add startup self-check and warnings.
5. Add project-local run tracking and basic events.
6. Update tests and docs to verify the MVP boundary.
7. Implement later phases through separate OpenSpec changes, starting with workflow runtime.

Rollback for the MVP is straightforward because this is a forked plugin: users can uninstall or stop loading `oh-my-opennewma` and continue using omo-slim separately. No runtime migration from omo-slim config is performed.

## Open Questions

- None for this blueprint. Later implementation planning may choose exact file names for bilingual prompt assets and exact CLI command names, as long as they satisfy the requirements in this change.
