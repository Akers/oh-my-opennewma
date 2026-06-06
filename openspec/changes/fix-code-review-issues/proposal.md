# fix-code-review-issues

## Summary

Fix 3 Critical + 9 Major issues identified during the MVP code review of commit `cd0ef2a`.

## Motivation

The MVP implementation (48 files, 3348 lines, 69 tests) passed typecheck and all tests, but a thorough code review revealed data integrity issues (tracking), potential regex bugs (JSONC parsing), and safety concerns (path traversal, atomic writes) that must be fixed before any external release.

## Scope

| ID | Severity | File | Issue |
|---|---|---|---|
| C1 | Critical | `src/cli/config-io.ts` | `stripJsonComments` regex mishandles strings containing `\"` |
| C2 | Critical | `src/tracking/lifecycle.ts` | `endRunTracking` overwrites `startedAt` with empty string |
| C3 | Critical | `src/cli/config-io.ts` | Atomic write leaks `.bak` files, leaves `.tmp` residue, no `fsync` |
| M1 | Major | `src/tracking/writer.ts` | `sessionId` path traversal — no whitelist validation |
| M2 | Major | `src/cli/config-io.ts` | `parseConfig` jsonc fallback logic is inverted |
| M3 | Major | `src/cli/config-io.ts` | `detectCurrentConfig` provider flags overwrite each other |
| M4 | Major | `src/tracking/safe-writer.ts` | No throttle on error logging — disk-full = console spam |
| M5 | Major | `src/utils/compat.ts` | `crossSpawn` stream collector has race condition |
| M6 | Major | `src/agents/loader.ts` | `getLocaleForLanguage` fallback `??` is dead code |
| M7 | Major | `src/cli/system.ts` | `cachedOpenCodePath` never invalidated |
| M8 | Major | `src/cli/legacy-detect.ts` | `readFileSync` entire file just for size; char count ≠ bytes |
| M9 | Major | `src/tracking/types.ts` + `writer.ts` + `lifecycle.ts` | `totalEvents` never incremented — dead field |

## Non-Goals

- Minor issues (m1-m13) deferred to v0.2
- Adding new features
- Refactoring module structure (delete barrels, etc.)

## Risk

Low. All changes are localized bug fixes with no architectural impact. Each fix has corresponding test coverage.
