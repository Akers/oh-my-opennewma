## ADDED Requirements

### Requirement: Product blueprint shall define the fork scope and phases
The blueprint SHALL define `oh-my-opennewma` as a localized OpenCode plugin fork of `oh-my-opencode-slim` v2.0.0-beta.13 and SHALL separate the product roadmap into MVP foundation, workflow runtime, observability/dashboard, and cross-project learning phases.

#### Scenario: Blueprint names all phases
- **WHEN** a maintainer reads the change artifacts
- **THEN** they can identify Phase 1 MVP, Phase 2 workflow runtime, Phase 3 observability and scheduler-backed review, and Phase 4 cross-project learning as separate roadmap phases

#### Scenario: MVP tasks are limited to phase one
- **WHEN** a maintainer reads `tasks.md`
- **THEN** the listed implementation tasks cover only the Phase 1 MVP foundation and do not require dashboard, daily review execution, scheduler integration, full workflow runtime, or cross-project learning implementation

### Requirement: Plugin foundation shall use new product identity
The MVP SHALL establish `oh-my-opennewma` as the runtime product identity across package metadata, CLI entrypoints, schema, installation documentation, and user-facing configuration examples.

#### Scenario: New identity is visible in setup material
- **WHEN** a user follows the MVP installation and configuration documentation
- **THEN** commands, package names, schema references, and examples refer to `oh-my-opennewma`

### Requirement: Runtime shall only read oh-my-opennewma configuration
The MVP runtime MUST read only the new `oh-my-opennewma` configuration brand and MUST NOT read, merge, or treat omo-slim legacy configuration as active runtime configuration.

#### Scenario: Valid new configuration exists
- **WHEN** the plugin starts with a valid `oh-my-opennewma` configuration
- **THEN** the plugin loads that configuration and applies supported MVP fields

#### Scenario: Only legacy configuration exists
- **WHEN** the plugin starts and only omo-slim legacy configuration is present
- **THEN** the plugin warns that legacy configuration is unsupported and does not load it

#### Scenario: Both new and legacy configuration exist
- **WHEN** the plugin starts with both configuration brands present
- **THEN** the plugin uses only `oh-my-opennewma` configuration and may warn that legacy configuration was ignored

### Requirement: Configuration schema shall expose MVP and reserved future fields
The configuration schema SHALL include MVP fields for `language`, Agent overrides, codegraph self-check behavior, run tracking, and daily review enablement as a reserved switch. It SHALL also reserve namespaced future configuration for workflow, scheduler, dashboard, and review capabilities without implying those future fields are active in the MVP.

#### Scenario: Reserved field is documented as future-facing
- **WHEN** a user reads configuration documentation for workflow, scheduler, dashboard, or daily review execution fields
- **THEN** the documentation marks unavailable MVP behavior as future-facing rather than currently active

### Requirement: Agent definitions shall support startup-time language selection
The MVP SHALL provide `zh-CN` and `en` Agent definition variants while keeping internal Agent IDs compatible with omo-slim. The configured `language` value SHALL select the loaded definition set at plugin startup and MUST NOT require hot switching.

#### Scenario: Chinese language is configured
- **WHEN** `language` is configured as `zh-CN`
- **THEN** built-in Agent prompts and display metadata load from the Chinese definition set while preserving internal Agent IDs

#### Scenario: English language is configured
- **WHEN** `language` is configured as `en`
- **THEN** built-in Agent prompts and display metadata load from the English definition set while preserving internal Agent IDs

#### Scenario: Unsupported language is configured
- **WHEN** `language` contains an unsupported value
- **THEN** configuration validation fails with a field-specific error

### Requirement: Agent display names shall prefer localized user-facing names
When OpenCode supports Agent display names, the MVP SHALL show localized display names from the selected language set. When display names are not supported, the runtime SHALL retain callable internal Agent IDs and documentation SHALL explain the fallback.

#### Scenario: Display names are supported
- **WHEN** OpenCode renders Agent display names and `language` is `zh-CN`
- **THEN** users see Chinese-friendly display names while Agent invocation remains internally compatible

#### Scenario: Display names are unavailable
- **WHEN** OpenCode does not support display names
- **THEN** users can still invoke Agents by their internal omo-slim-compatible IDs

### Requirement: Codegraph shall be a required external dependency
The MVP SHALL treat codegraph as a required external dependency and SHALL include installation and setup guidance in plugin documentation. The MVP MUST NOT reimplement a complex codegraph indexer inside the plugin.

#### Scenario: User reads installation documentation
- **WHEN** a user reads installation documentation
- **THEN** the documentation includes codegraph installation instructions and explains that codegraph must be available for code indexing guidance

#### Scenario: MVP implementation scope is reviewed
- **WHEN** a maintainer reviews MVP scope
- **THEN** they can see that deep internal codegraph indexing is excluded from Phase 1

### Requirement: Startup shall self-check codegraph availability
The MVP startup flow SHALL check whether codegraph is available by probing the command or equivalent configured executable. If unavailable, startup SHALL warn clearly with the impact and installation guidance.

#### Scenario: Codegraph is available
- **WHEN** startup probes codegraph and receives a valid version or help response
- **THEN** the plugin records codegraph as available and does not emit a missing-dependency warning

#### Scenario: Codegraph command is missing
- **WHEN** startup cannot find or execute codegraph
- **THEN** the plugin warns that codegraph is unavailable and includes installation guidance

#### Scenario: Project index is not initialized
- **WHEN** codegraph is installed but the current project lacks an initialized index
- **THEN** the plugin warns with initialization guidance and does not silently mutate project indexing state

### Requirement: Codemap-facing assets shall be replaced by codegraph-facing assets
The MVP SHALL replace codemap-facing documentation, prompt guidance, and skill entrypoints with codegraph-facing naming and usage guidance.

#### Scenario: User searches documentation for code indexing guidance
- **WHEN** a user reads plugin docs or built-in code-reading guidance
- **THEN** the guidance refers to codegraph rather than codemap

### Requirement: Project runs shall be tracked locally
The MVP SHALL create project-level run tracking under `.oh-my-opennewma/runs/<session-id>/` and SHALL store at least `run.json` and `events.jsonl`.

#### Scenario: A run starts
- **WHEN** an instrumented plugin session begins
- **THEN** the plugin creates or opens `.oh-my-opennewma/runs/<session-id>/run.json` and `.oh-my-opennewma/runs/<session-id>/events.jsonl`

#### Scenario: Run summary is updated
- **WHEN** the run status changes
- **THEN** `run.json` records session metadata, status, start/end timestamps when available, configuration summary, and Agent summary

### Requirement: Run events shall capture MVP observability signals
The MVP SHALL append structured events for plan, delegation, scheduling, Agent status, error, and retry activity to `events.jsonl`.

#### Scenario: Delegation occurs
- **WHEN** the orchestrator delegates work to an Agent
- **THEN** an event records the delegated Agent, task summary, timestamp, and current run/session identifier

#### Scenario: Error or retry occurs
- **WHEN** an Agent or orchestration step reports an error or retry
- **THEN** an event records the error or retry type and updates the run summary counts

#### Scenario: Tracking write fails
- **WHEN** the plugin cannot write a tracking event
- **THEN** the plugin warns and continues core Agent collaboration without silently losing the failure

### Requirement: Methodology shall be represented as product principles
The blueprint SHALL represent the methodology as product principles including Chinese-first localization, seeking truth from facts, investigation before action, staged acceptance, and restrained runtime expression. Runtime prompts and UI MUST NOT hard-code excessive political language when practical product wording is sufficient.

#### Scenario: Runtime prompts are reviewed
- **WHEN** maintainers review built-in runtime prompts or UI copy
- **THEN** they find product principles expressed as practical collaboration guidance rather than excessive political slogans

### Requirement: Future workflow runtime shall be specified as phase two
The blueprint SHALL define Phase 2 workflow runtime as a future capability including YAML DAG workflow files, workflow matcher, temporary and formal workflow lifecycle, Agent adapter boundaries, and workflow event integration. The MVP SHALL only reserve compatible configuration, directories, and event interfaces for this future work.

#### Scenario: MVP scope is checked for workflow runtime
- **WHEN** a maintainer reviews MVP tasks
- **THEN** no task requires implementing a full YAML DAG runtime

#### Scenario: Future workflow design is reviewed
- **WHEN** a maintainer reviews the blueprint
- **THEN** they can identify YAML DAG, matcher, temporary/formal workflow files, Agent adapter, and event integration as Phase 2 targets

### Requirement: Future observability and scheduling shall be staged after MVP
The blueprint SHALL define dashboard, daily review reports, scheduler integration, and project-level metrics as staged future capabilities after MVP run tracking. Scheduler integration SHALL prefer `opencode-scheduler` first and define a lightweight adapter fallback if it is unavailable.

#### Scenario: Observability roadmap is reviewed
- **WHEN** a maintainer reviews the blueprint
- **THEN** they can identify project run tracking as MVP, workflow events as Phase 2, dashboard and daily reports as Phase 3, and cross-project learning as Phase 4

#### Scenario: Scheduler roadmap is reviewed
- **WHEN** a maintainer reviews scheduling requirements
- **THEN** they can identify `opencode-scheduler` as the preferred Phase 3 integration path and a lightweight adapter as fallback

### Requirement: Future learning loop shall be defined as phase four
The blueprint SHALL define cross-project review, user profile, persistent memory, and extraction of repeated project work into skills or formal workflows as Phase 4 capabilities. The MVP MUST NOT implement these learning loops.

#### Scenario: Learning roadmap is reviewed
- **WHEN** a maintainer reviews future capabilities
- **THEN** cross-project review, user profile, persistent memory, and skill/workflow extraction are clearly assigned to Phase 4

#### Scenario: MVP task scope is reviewed for learning loops
- **WHEN** a maintainer reviews MVP tasks
- **THEN** no task requires implementing cross-project review, user profiling, persistent memory, or automatic skill/workflow extraction
