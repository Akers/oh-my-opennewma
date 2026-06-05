## Why

`oh-my-opennewma` should eventually learn from repeated work across projects, but learned behavior must be evidence-backed and reviewable. A Phase 4 learning loop converts daily review evidence into candidate memories, user profile updates, skills, and formal workflows without silently changing user-level behavior.

## What Changes

- Add cross-project evidence aggregation from project reviews, cross-project summaries, run events, workflow events, and user feedback.
- Add reviewable persistent memory candidates with evidence, confidence, scope, and provenance.
- Add user profile updates based on stable repeated patterns rather than one-off ambiguous events.
- Add candidate skill extraction from repeated, high-value, reproducible project work.
- Add candidate workflow extraction from repeated successful multi-step workflows.
- Add promotion from project-level capabilities to user-level capabilities with explicit approval.
- Add learning reports and controls to inspect, disable, or roll back learned artifacts.

## Capabilities

### New Capabilities

- `learning-loop`: Phase 4 requirements for cross-project review, persistent memory, user profile, and promotion of repeated work into skills or formal workflows.

### Modified Capabilities

- None.

## Impact

- Affected areas include review report ingestion, evidence aggregation, candidate generation, approval workflows, memory/profile storage, skill/workflow writing, provenance tracking, documentation, and tests.
- This change depends conceptually on Phase 3 review reports and Phase 2 workflow artifacts.
- Safety impact: learned artifacts must preserve provenance, avoid automatic activation without approval, and support disabling or rollback.
