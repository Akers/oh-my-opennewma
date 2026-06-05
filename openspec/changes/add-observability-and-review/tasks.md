## 1. Event Reading And Metrics

- [ ] 1.1 Implement readers for Phase 1 run events and Phase 2 workflow events.
- [ ] 1.2 Implement derived metric calculators for duration, errors, retries, acceptance, interruptions, corrections, Agent activity, model requests, and token usage.
- [ ] 1.3 Implement unavailable-metric handling for missing, malformed, or insufficient event data.
- [ ] 1.4 Add tests for metric derivation, unavailable metrics, malformed event handling, and source-event traceability.

## 2. Dashboard

- [ ] 2.1 Implement dashboard launch command or server entrypoint.
- [ ] 2.2 Implement task board and task status overview views.
- [ ] 2.3 Implement workflow run state and scheduled task overview views.
- [ ] 2.4 Implement review summary and Agent activity summary views.
- [ ] 2.5 Implement model request and token reporting by overview, project, and Agent dimensions.
- [ ] 2.6 Add tests or browser smoke checks for required dashboard views and dimension switching.

## 3. Daily Review Reports

- [ ] 3.1 Implement eligibility filtering that skips unfinished tasks.
- [ ] 3.2 Implement stale-task detection using a configurable threshold with seven days as the default.
- [ ] 3.3 Implement project-level daily review report generation for completed and stale eligible sessions.
- [ ] 3.4 Implement behavior for projects with no eligible sessions.
- [ ] 3.5 Add tests for unfinished task skipping, stale task inclusion, project report output, and empty-summary behavior.

## 4. Cross-Project Reports

- [ ] 4.1 Implement report root resolution with `$HOME/omo-nema/reports` as the default.
- [ ] 4.2 Implement cross-project daily summary generation from project-level reports.
- [ ] 4.3 Implement warning behavior when the report root cannot be created or written.
- [ ] 4.4 Add tests for report root handling, multi-project summary generation, and write failure warnings.

## 5. Scheduler Integration

- [ ] 5.1 Implement scheduler backend detection that prefers `opencode-scheduler`.
- [ ] 5.2 Implement lightweight scheduler adapter contract for fallback backends.
- [ ] 5.3 Register daily review and configured periodic workflows through the active scheduler backend.
- [ ] 5.4 Emit scheduled job events for registration, execution, success, and failure.
- [ ] 5.5 Add tests for available scheduler, unavailable scheduler warning, fallback adapter, and scheduled job failure visibility.

## 6. Documentation And Verification

- [ ] 6.1 Document dashboard launch, report locations, daily review eligibility, metric definitions, scheduler configuration, and unavailable-metric behavior.
- [ ] 6.2 Run typecheck, unit tests, report generation tests, scheduler tests, and dashboard smoke checks.
- [ ] 6.3 Verify dashboard and reports derive from event evidence rather than independent state.
