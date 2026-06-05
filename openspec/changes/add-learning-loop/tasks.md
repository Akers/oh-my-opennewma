## 1. Evidence Aggregation

- [ ] 1.1 Implement ingestion for project daily reports, cross-project summaries, run events, workflow events, and user feedback.
- [ ] 1.2 Implement provenance records linking each learning conclusion to source projects, reports, dates, and evidence.
- [ ] 1.3 Implement confidence scoring and insufficient-evidence rejection.
- [ ] 1.4 Add tests for evidence ingestion, provenance preservation, low-confidence marking, and insufficient-evidence rejection.

## 2. Memory And Profile Candidates

- [ ] 2.1 Implement persistent memory candidate generation with summary, evidence, confidence, scope, and proposed storage level.
- [ ] 2.2 Implement user profile candidate generation from stable repeated patterns.
- [ ] 2.3 Prevent automatic profile updates from single ambiguous events.
- [ ] 2.4 Add approval flow for memory and profile candidates.
- [ ] 2.5 Add tests for memory proposal, memory approval, stable preference detection, and ambiguous single-event rejection.

## 3. Skill And Workflow Candidates

- [ ] 3.1 Implement repeated work pattern detection for candidate skills.
- [ ] 3.2 Generate skill candidates with triggers, steps, outputs, tools, safety constraints, and evidence.
- [ ] 3.3 Implement repeated workflow pattern detection from temporary workflows and execution traces.
- [ ] 3.4 Generate workflow candidates with YAML draft, trigger metadata, Agent preferences, safety limits, outputs, and evidence.
- [ ] 3.5 Add tests for skill candidate generation, workflow candidate generation, approval, and promotion output.

## 4. Promotion And Scope Control

- [ ] 4.1 Implement project-level to user-level promotion proposals for similar approved skills or workflows across projects.
- [ ] 4.2 Implement approval and rejection outcomes for promotion proposals.
- [ ] 4.3 Preserve project-level artifacts when user-level promotion is rejected.
- [ ] 4.4 Add tests for cross-project similarity detection, promotion approval, promotion rejection, and scope preservation.

## 5. Learning Reports And Reversibility

- [ ] 5.1 Generate cross-project learning reports listing accepted changes, rejected candidates, pending candidates, evidence, and follow-up recommendations.
- [ ] 5.2 Implement no-candidate report output.
- [ ] 5.3 Implement inspection of active learned memories, profile entries, skills, and workflows.
- [ ] 5.4 Implement disabling or rollback for learned artifacts so they no longer affect routing, prompting, or matching.
- [ ] 5.5 Add tests for learning report generation, no-candidate reports, inspection metadata, disabling, and rollback.

## 6. Documentation And Verification

- [ ] 6.1 Document learning evidence sources, candidate review, approval, promotion scopes, provenance, privacy safeguards, and rollback behavior.
- [ ] 6.2 Run typecheck, unit tests, learning-loop integration tests, and report generation tests.
- [ ] 6.3 Verify no learned artifact becomes active without approval.
