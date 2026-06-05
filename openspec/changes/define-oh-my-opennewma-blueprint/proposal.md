## Why

`oh-my-opennewma` needs a clear product blueprint before implementation begins because the raw requirements span a forked OpenCode plugin, localized agents, codegraph integration, workflow orchestration, observability, reports, dashboards, scheduling, and long-term learning loops. This change establishes the full product direction while keeping the first implementation phase small enough to build and verify.

## What Changes

- Define `oh-my-opennewma` as a localized, China-oriented fork of `oh-my-opencode-slim` v2.0.0-beta.13 that should reuse omo-slim architecture and code patterns wherever practical.
- Define a phased product blueprint:
  - Phase 1 MVP: runnable plugin foundation, new product/config naming, codegraph required dependency checks, bilingual agent definitions, and project-level run tracking.
  - Phase 2: lightweight YAML workflow engine with workflow matching, temporary/formal workflow files, events, and Agent adapter boundaries.
  - Phase 3: observability dashboard, daily review reports, scheduler integration, and project-level metrics.
  - Phase 4: cross-project review, user profile, persistent memory, and extraction of repeated work into skills or formal workflows.
- **BREAKING**: Use `oh-my-opennewma` as the only supported configuration brand and do not read or merge omo-slim legacy configuration at runtime.
- Require codegraph as an external dependency. Installation documentation must include codegraph setup commands, and plugin startup must warn when codegraph is unavailable.
- Keep internal Agent IDs compatible with omo-slim while providing `zh-CN` and `en` agent definitions selected by a startup-time `language` configuration value.
- Add project-level run tracking under `.oh-my-opennewma/runs/<session-id>/` for plan, delegation, scheduling, Agent status, timestamps, errors, and retries.
- Capture the project's methodology as product principles: Chinese-first localization, seeking truth from facts, investigation before action, staged acceptance, and restrained runtime/UI expression.

## Capabilities

### New Capabilities

- `opennewma-blueprint`: Product-wide requirements for the `oh-my-opennewma` fork, including MVP foundation behavior, bilingual agents, codegraph dependency handling, run tracking, and staged future platform capabilities.

### Modified Capabilities

- None.

## Impact

- Affected code areas will follow omo-slim's TypeScript/Bun/OpenCode plugin structure, especially package/CLI entrypoints, config schema and loader, agent creation, prompt/skill assets, startup hooks, documentation, and tests.
- Runtime behavior changes include new product naming, new configuration discovery, codegraph availability checks, bilingual agent prompt loading, and run tracking file writes.
- External dependency impact: codegraph becomes a required user-installed dependency for the plugin experience.
- Future planning impact: Phase 2-4 are identified as follow-up OpenSpec changes rather than implementation requirements inside this MVP blueprint change.
- Documentation impact: installation, configuration, codegraph setup, agent language selection, MVP boundaries, and staged roadmap need first-class documentation.
