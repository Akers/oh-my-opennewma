## Context

Phase 4 builds on project review reports and cross-project daily summaries. Its purpose is not merely to report what happened, but to identify repeated patterns that can become persistent memory, user profile updates, project or user-level skills, and reusable workflows. Because learned behavior can affect future prompts and routing, the design requires evidence, provenance, approval, and rollback.

## Goals / Non-Goals

**Goals:**

- Aggregate cross-project evidence from reports, events, workflows, and user feedback.
- Generate reviewable memory and user profile candidates.
- Generate candidate skills and formal workflows from repeated work.
- Promote project-level capabilities to user-level capabilities only with evidence and approval.
- Provide inspection, disabling, and rollback controls for learned artifacts.

**Non-Goals:**

- Fully automatic activation of user-level learned behavior.
- Replacing user instructions or project specs with inferred preferences.
- Learning from single ambiguous events.

## Decisions

### Decision 1: Require provenance for every learned artifact

Every memory, profile entry, skill candidate, and workflow candidate records source reports and evidence. This keeps learning inspectable and reversible.

Alternatives considered:

- Store only summarized conclusions. This is compact but makes it impossible to audit or correct bad learning.

### Decision 2: Use candidate review before activation

The system proposes learned artifacts, then users or maintainers approve them before they become active at project or user scope.

Alternatives considered:

- Automatic activation. This is convenient but can encode mistakes, sensitive context, or outdated preferences.

### Decision 3: Promote across scopes only after repeated evidence

Project-level skills and workflows can become user-level only when multiple projects show similar approved patterns.

Alternatives considered:

- Promote from a single successful project. This is fast but overfits.

## Risks / Trade-offs

- [Risk] Learning can preserve sensitive or stale information. -> Mitigation: require provenance, scope, approval, and rollback.
- [Risk] Candidate generation can produce noisy suggestions. -> Mitigation: use confidence thresholds and reject insufficient evidence.
- [Risk] User profile can become overconfident. -> Mitigation: do not update profile from single ambiguous events.

## Migration Plan

1. Add report ingestion and evidence aggregation.
2. Add candidate memory and user profile generation.
3. Add candidate skill generation.
4. Add candidate workflow generation.
5. Add approval, promotion, inspection, disable, and rollback flows.
6. Add learning reports and tests.

## Open Questions

- Exact storage backend for user-level memory can be chosen during implementation, as long as provenance and rollback are preserved.
