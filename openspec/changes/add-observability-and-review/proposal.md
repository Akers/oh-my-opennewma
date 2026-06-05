## Why

`oh-my-opennewma` needs observability and review surfaces after run tracking and workflow events exist, otherwise Agent orchestration remains difficult to inspect and improve. A dashboard plus daily review reports turns project evidence into operational visibility and phased learning inputs.

## What Changes

- Add an event-backed observability model derived from run and workflow events.
- Add a launchable project dashboard with task board, workflow state, task status, scheduled task overview, review summaries, Agent activity, and model request/token reporting.
- Add project-level daily review reports for completed or stale eligible sessions.
- Add cross-project daily summaries under the configured report root, defaulting to `$HOME/omo-nema/reports`.
- Add scheduler integration that prefers `opencode-scheduler` and falls back to a lightweight adapter contract.
- Add metric reporting for duration, errors, retries, acceptance, interruptions, corrections, Agent activity, model requests, tokens, and optional sentiment.

## Capabilities

### New Capabilities

- `observability-and-review`: Phase 3 requirements for project observability, dashboard views, daily review reports, scheduler integration, scheduled task visibility, and metric reporting.

### Modified Capabilities

- None.

## Impact

- Affected areas include event readers, derived metric calculators, dashboard server/UI, report generation, scheduler adapter, configuration, report storage, documentation, and tests.
- This change depends conceptually on Phase 1 run tracking and Phase 2 workflow events.
- Privacy and reliability impact: reports must mark unavailable metrics honestly, skip unfinished tasks, avoid fabricating sentiment, and warn when report roots or scheduler backends are unavailable.
