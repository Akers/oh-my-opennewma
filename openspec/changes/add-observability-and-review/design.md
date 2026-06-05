## Context

Phase 3 builds on Phase 1 run tracking and Phase 2 workflow events. The raw requirements ask for project dashboards, daily review, task metrics, scheduled reviews, Agent reports, model request/token reporting, and cross-project summaries. This design keeps observability evidence-backed: reports and dashboards derive from recorded events rather than maintaining competing state.

## Goals / Non-Goals

**Goals:**

- Provide a launchable dashboard for current project operational state.
- Generate project-level daily review reports from eligible sessions.
- Generate cross-project daily summaries under the configured report root.
- Integrate scheduling through `opencode-scheduler` first, with a lightweight adapter fallback.
- Compute metrics from evidence and mark unavailable metrics honestly.

**Non-Goals:**

- Implement Phase 4 persistent memory, user profile, or skill/workflow promotion.
- Replace Phase 1 or Phase 2 event storage.
- Perform sentiment analysis unless configured and available.

## Decisions

### Decision 1: Use events as the primary evidence source

Dashboard views and reports derive from run and workflow events. This preserves traceability and prevents dashboards from inventing state that the runtime did not record.

Alternatives considered:

- Dashboard-owned state. This is faster for UI iteration but risks divergence from real task execution.

### Decision 2: Separate live status from historical reports

In-progress runs appear in live operational views, while completed daily reports appear in historical report views. This avoids treating unfinished tasks as completed review material.

Alternatives considered:

- One combined report/status view. This is simpler but blurs operational status with retrospective analysis.

### Decision 3: Prefer opencode-scheduler but define an adapter contract

The scheduler should use `opencode-scheduler` when available, because the raw requirements mention it directly. A fallback adapter contract prevents the architecture from being locked to one plugin.

Alternatives considered:

- Build a scheduler from scratch in Phase 3. This adds unnecessary platform work.

## Risks / Trade-offs

- [Risk] Metrics can be misleading if source events are incomplete. -> Mitigation: mark metrics unavailable rather than fabricating values.
- [Risk] Dashboard scope can sprawl. -> Mitigation: require the specified operational views first and defer advanced customization.
- [Risk] Scheduler backend may be unavailable. -> Mitigation: warn clearly and keep manual report generation possible.

## Migration Plan

1. Add event readers and metric derivation utilities.
2. Add dashboard launch command/server and core views.
3. Add daily review report generation for eligible sessions.
4. Add cross-project summary generation and report root handling.
5. Add scheduler integration and scheduled-task visibility.
6. Add docs and tests for metrics, dashboard, reports, and scheduling.

## Open Questions

- Exact dashboard visual design can be decided during implementation, as long as required views and dimensions are present.
