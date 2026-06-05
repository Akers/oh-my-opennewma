## ADDED Requirements

### Requirement: Observability shall derive from run and workflow events
Phase 3 observability SHALL use Phase 1 run events and Phase 2 workflow events as the primary evidence source for dashboards, reports, and metrics. Derived views MUST NOT replace or contradict the underlying event stream.

#### Scenario: Dashboard loads a project
- **WHEN** the dashboard loads a project managed by `oh-my-opennewma`
- **THEN** it derives task, workflow, Agent, error, retry, and timing views from recorded run and workflow events

#### Scenario: Event stream is incomplete
- **WHEN** required event data is missing or malformed
- **THEN** reports and dashboard views mark the affected metric as unavailable rather than fabricating a value

### Requirement: Dashboard shall expose project operational state
The Phase 3 dashboard SHALL provide a web UI that users can launch to inspect current projects managed by `oh-my-opennewma`. It SHALL include task board, workflow run state, task status overview, scheduled task overview, review report summary, Agent activity summary, and model request/token reporting dimensions.

#### Scenario: User opens dashboard
- **WHEN** the user launches the dashboard
- **THEN** they can see current project tasks, active or recent workflows, scheduled tasks, review summaries, Agent activity, and token/request metrics where data is available

#### Scenario: User changes reporting dimension
- **WHEN** the user selects overview, project, or Agent dimension
- **THEN** request and token statistics update to that dimension

### Requirement: Dashboard shall separate live status from historical reports
The Phase 3 dashboard SHALL distinguish current operational state from historical review reports. Live status SHALL show in-progress runs and scheduled tasks, while reports SHALL show completed review outputs.

#### Scenario: In-progress run appears
- **WHEN** a run is still active
- **THEN** the dashboard shows it in live status views and excludes it from completed daily review summaries

#### Scenario: Completed review exists
- **WHEN** a daily review report has been generated
- **THEN** the dashboard shows the report in historical review views

### Requirement: Metrics shall cover task, quality, efficiency, acceptance, and interaction signals
Phase 3 metrics SHALL include task execution duration, error count, retry count, code correctness proxy, user acceptance pass rate, user interruption count, user correction count, Agent activity, model request count, and token usage. Sentiment analysis SHALL be included only when configured and available.

#### Scenario: Metrics are computed
- **WHEN** completed run events contain sufficient evidence
- **THEN** the system computes task duration, errors, retries, acceptance, interruptions, corrections, Agent activity, model request count, and token usage

#### Scenario: Sentiment analysis disabled
- **WHEN** sentiment analysis is disabled or unavailable
- **THEN** reports omit sentiment metrics or mark them unavailable

### Requirement: Daily review shall process only eligible sessions
When daily review is enabled, Phase 3 review generation SHALL skip unfinished tasks and SHALL treat sessions with no progress beyond the configured stale-task threshold as dead-task review candidates. The default stale-task threshold SHALL be seven days unless overridden by configuration.

#### Scenario: Unfinished task exists
- **WHEN** daily review scans a session that is still in progress
- **THEN** the session is skipped for ordinary completed-task review

#### Scenario: Stale task exceeds threshold
- **WHEN** a session has no progress beyond the configured stale-task threshold
- **THEN** daily review includes it as a dead-task candidate

### Requirement: Daily review reports shall be generated per project
Phase 3 daily review SHALL generate project-level review reports that summarize completed work, metrics, failures, repeated patterns, lessons learned, and candidate skills or workflows discovered from that project.

#### Scenario: Project has completed sessions
- **WHEN** daily review runs for a project with completed eligible sessions
- **THEN** it writes a project-level report with metrics, lessons, repeated work patterns, and candidate reusable capability findings

#### Scenario: Project has no eligible sessions
- **WHEN** daily review runs for a project without eligible completed or stale sessions
- **THEN** it records that no review report was generated or writes an empty-summary report according to configuration

### Requirement: Cross-project daily summary shall be staged from project reports
Phase 3 SHALL generate a daily cross-project summary from project-level review reports and store it under the configured report root, defaulting to `$HOME/omo-nema/reports`.

#### Scenario: Multiple project reports exist
- **WHEN** daily review completes project-level reports for multiple projects
- **THEN** it writes a cross-project summary report for that date under the report root

#### Scenario: Report root is unavailable
- **WHEN** the configured report root cannot be created or written
- **THEN** the system warns and does not silently discard review output

### Requirement: Scheduler integration shall prefer opencode-scheduler
Phase 3 scheduling SHALL prefer `opencode-scheduler` for daily review and periodic workflow triggers. If `opencode-scheduler` is unavailable, the system SHALL support a lightweight scheduler adapter contract and warn when no scheduler backend is active.

#### Scenario: opencode-scheduler is available
- **WHEN** scheduler integration starts and `opencode-scheduler` is available
- **THEN** daily review and configured periodic workflows are registered through it

#### Scenario: Scheduler is unavailable
- **WHEN** no scheduler backend is available
- **THEN** the system warns that scheduled review and periodic workflows will not run automatically

### Requirement: Scheduled tasks shall be observable
Phase 3 SHALL expose scheduled daily review and periodic workflow jobs in dashboard and report metadata, including schedule, next run time where available, last run time, status, and last failure.

#### Scenario: Scheduled review exists
- **WHEN** daily review is scheduled
- **THEN** dashboard scheduled-task views show its schedule, next run, last run, status, and failures where available

#### Scenario: Scheduled job fails
- **WHEN** a scheduled review or workflow job fails
- **THEN** the failure is recorded as an event and shown in scheduled-task overview
