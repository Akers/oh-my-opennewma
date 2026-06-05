## ADDED Requirements

### Requirement: Learning loop shall aggregate cross-project evidence
Phase 4 learning SHALL aggregate evidence from project-level daily review reports, cross-project summaries, run events, workflow events, and user feedback. It MUST preserve provenance linking learned conclusions back to source projects and reports.

#### Scenario: Learning job reads reports
- **WHEN** the learning loop processes daily reports
- **THEN** it records which project reports and dates contributed to each learning conclusion

#### Scenario: Source evidence is missing
- **WHEN** a proposed learning has insufficient source evidence
- **THEN** the learning loop marks it as low confidence or rejects it

### Requirement: Persistent memory shall be explicit and reviewable
Phase 4 SHALL extract candidate persistent memories from repeated cross-project patterns and user preferences. Candidate memories SHALL include summary, evidence, confidence, scope, and proposed storage level, and SHALL require review before becoming active user-level memory.

#### Scenario: Candidate memory is proposed
- **WHEN** repeated evidence supports a persistent memory
- **THEN** the system creates a candidate with evidence, confidence, scope, and proposed storage level

#### Scenario: Candidate memory is approved
- **WHEN** the user approves a candidate memory
- **THEN** the memory becomes active at the approved scope and records its provenance

### Requirement: User profile shall be derived from stable patterns
Phase 4 SHALL maintain a user profile from stable, repeated patterns such as preferred workflow style, quality bar, interruption/correction patterns, language preference, risk tolerance, and recurring project domains. The user profile MUST NOT be updated from a single ambiguous event.

#### Scenario: Stable preference appears
- **WHEN** multiple reviewed projects show the same user preference with sufficient confidence
- **THEN** the system proposes a user profile update

#### Scenario: Ambiguous single event appears
- **WHEN** only one ambiguous interaction suggests a preference
- **THEN** the system does not update the user profile automatically

### Requirement: Repeated project work shall produce skill candidates
Phase 4 SHALL identify repeated, high-value, reproducible work patterns and convert them into candidate skills. Skill candidates SHALL include trigger conditions, workflow steps, required tools, expected outputs, safety constraints, and evidence from source projects.

#### Scenario: Repeated work pattern is found
- **WHEN** review evidence shows a recurring task pattern across projects or repeated sessions
- **THEN** the system creates a skill candidate with triggers, steps, outputs, constraints, and evidence

#### Scenario: Skill candidate is approved
- **WHEN** a user or maintainer approves a skill candidate
- **THEN** the system writes or promotes the skill at the approved project or user scope

### Requirement: Repeated workflow patterns shall produce workflow candidates
Phase 4 SHALL identify repeated multi-step workflows and convert them into candidate formal workflows. Workflow candidates SHALL include YAML definition draft, trigger metadata, Agent preferences, safety limits, expected outputs, and evidence from source executions.

#### Scenario: Repeated workflow pattern is found
- **WHEN** multiple temporary workflows or execution traces show a similar successful process
- **THEN** the system creates a formal workflow candidate with definition draft and evidence

#### Scenario: Workflow candidate is approved
- **WHEN** a user or maintainer approves a workflow candidate
- **THEN** the workflow is promoted to the approved workflow scope and indexed for future matching

### Requirement: Project-level capabilities may be promoted to user-level capabilities
Phase 4 SHALL support promoting project-level skills or workflows to user-level capabilities when similar candidates appear across multiple projects with sufficient evidence and approval.

#### Scenario: Similar skills appear across projects
- **WHEN** multiple projects produce substantially similar approved skill candidates
- **THEN** the system proposes a user-level skill promotion

#### Scenario: Promotion is rejected
- **WHEN** the user rejects a promotion
- **THEN** project-level skills remain unchanged and no user-level capability is activated

### Requirement: Learning reports shall be generated after promotion analysis
Phase 4 SHALL generate cross-project learning reports after memory, profile, skill, and workflow promotion analysis. Reports SHALL list accepted changes, rejected candidates, pending candidates, evidence, and follow-up recommendations.

#### Scenario: Promotion analysis completes
- **WHEN** the learning loop finishes analyzing reports and candidates
- **THEN** it writes a cross-project learning report with accepted, rejected, and pending outcomes

#### Scenario: No candidates are found
- **WHEN** the learning loop finds no memory, profile, skill, or workflow candidates
- **THEN** it writes a report stating that no promotions were recommended

### Requirement: Learning loop shall protect user control and reversibility
Phase 4 SHALL provide a way to inspect, disable, or roll back active learned memories, profile entries, skills, and workflows. Learned artifacts SHALL record creation time, source evidence, approval status, and scope.

#### Scenario: User inspects learned artifact
- **WHEN** the user views an active learned memory, profile entry, skill, or workflow
- **THEN** the system shows creation time, source evidence, approval status, and scope

#### Scenario: User disables learned artifact
- **WHEN** the user disables or rolls back a learned artifact
- **THEN** the artifact no longer influences future routing, prompting, or workflow matching
