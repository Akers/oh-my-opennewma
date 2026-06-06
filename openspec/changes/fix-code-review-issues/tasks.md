# fix-code-review-issues — Tasks

> **Schema:** quick-fix (proposal + tasks only)
> **Parent change:** define-oh-my-opennewma-blueprint (archived)
> **Estimated time:** ~3h

## Section 1: Critical Fixes

### Task 1.1: C1 — Fix `stripJsonComments` regex bug
- [ ] **File:** `src/cli/config-io.ts`
- [ ] Replace the regex-based `stripJsonComments` with a character-level state machine implementation
- [ ] The state machine must correctly handle: escaped quotes `\"`, single-line `//` comments, multi-line `/* */` comments, string literals with escaped characters, and trailing commas before `}` or `]`
- [ ] **Test:** `tests/cli/strip-json-comments.test.ts`
  - Test strings containing `\"` (escaped quotes)
  - Test Windows-style paths `"C:\\path\\to\\file"`
  - Test nested quotes `"he said \"hello // not a comment\""`
  - Test multi-line strings with `//` inside
  - Test trailing commas in objects and arrays
  - Test that valid JSON without comments passes through unchanged
- [ ] Verify: `bun test tests/cli/strip-json-comments.test.ts`

### Task 1.2: C2 — Fix `endRunTracking` overwriting `startedAt`
- [ ] **File:** `src/tracking/lifecycle.ts`
- [ ] Modify `endRunTracking` to:
  1. Read the existing `run.json` file using `readFileSync`
  2. Parse it as `RunSummary`
  3. Merge only the end-of-run fields: `status`, `endedAt`, `totalEvents` (from existing + appended events count)
  4. Preserve `startedAt`, `agent`, `model`, `sessionId` from the existing file
- [ ] Import `readFileSync`, `existsSync` from `node:fs` and `join` from `node:path`
- [ ] Import `RUN_JSON_FILENAME` from `./writer` and `getRunTrackingDir` from `../cli/paths`
- [ ] **Test:** `tests/tracking/lifecycle-end.test.ts`
  - Test that `endRunTracking` preserves `startedAt` from the original run
  - Test that `startedAt` is empty string only when run.json doesn't exist yet
  - Test that `agent` and `sessionId` are preserved
  - Test that `status` and `endedAt` are correctly set
- [ ] Verify: `bun test tests/tracking/lifecycle-end.test.ts`

### Task 1.3: C3 — Fix atomic write (extract `atomicWriteJson`, cleanup `.bak`, add `fsync`)
- [ ] **File:** `src/cli/config-io.ts`
- [ ] Extract a shared `atomicWriteJson(filePath: string, data: unknown): void` function that:
  1. Writes to a `.tmp` file with `fs.openSync` + `fs.writeFileSync` + `fs.fsyncSync` + `fs.closeSync`
  2. Renames `.tmp` to target via `renameSync`
  3. Cleans up `.tmp` on error (try/catch + unlinkSync)
  4. Does NOT create `.bak` files (removes backup logic)
- [ ] Add imports: `openSync, closeSync, fsyncSync, unlinkSync` from `node:fs`
- [ ] Replace `writeConfig` body with a call to `atomicWriteJson`
- [ ] Replace `writeLiteConfig`'s write block with a call to `atomicWriteJson`
- [ ] **Test:** `tests/cli/atomic-write.test.ts`
  - Test that `.tmp` file is cleaned up on write failure
  - Test that no `.bak` file is created
  - Test that the written content is valid JSON
  - Test that the function handles the happy path (write succeeds)
- [ ] Verify: `bun test tests/cli/atomic-write.test.ts`

## Section 2: Major Fixes

### Task 2.1: M1 — Add `sessionId` whitelist validation to tracking writer
- [ ] **File:** `src/tracking/writer.ts`
- [ ] Add a `validateSessionId(sessionId: string): void` function that throws `Error` if `sessionId` does not match `/^[A-Za-z0-9_-]+$/`
- [ ] Call `validateSessionId(sessionId)` at the top of both `writeRunSummary` and `appendRunEvent`
- [ ] **Test:** `tests/tracking/writer-validation.test.ts`
  - Test valid session IDs pass (alphanumeric, dashes, underscores)
  - Test path traversal `../../etc/passwd` throws
  - Test empty string throws
  - Test IDs with special characters throw (`../`, `\\`, `:`)
- [ ] Verify: `bun test tests/tracking/writer-validation.test.ts`

### Task 2.2: M2 — Fix `parseConfig` jsonc fallback logic
- [ ] **File:** `src/cli/config-io.ts`
- [ ] Modify `parseConfigFile` to return `{ config, error, exists: boolean }`
- [ ] Update `parseConfig`: only try `.jsonc` fallback when `!result.exists` (file truly doesn't exist), not when it exists but is empty/invalid
- [ ] **Test:** Update existing `tests/cli/config-io.test.ts` or add new cases
  - Test: `.json` exists with valid content → returns config, no `.jsonc` attempt
  - Test: `.json` doesn't exist → tries `.jsonc`
  - Test: `.json` exists but is empty → returns null, does NOT try `.jsonc`
  - Test: `.json` exists but has parse error → returns error, does NOT try `.jsonc`
- [ ] Verify: `bun test tests/cli/config-io.test.ts`

### Task 2.3: M3 — Fix `detectCurrentConfig` provider flag overwrite
- [ ] **File:** `src/cli/config-io.ts`
- [ ] In `detectCurrentConfig`, change the lite config detection block to use `||=` (logical OR assignment) instead of direct assignment for all `has*` flags:
  ```ts
  result.hasOpenAI ||= models.some(...)
  result.hasAnthropic ||= models.some(...)
  result.hasCopilot ||= models.some(...)
  result.hasZaiPlan ||= models.some(...)
  result.hasOpencodeZen ||= models.some(...)
  ```
- [ ] **Test:** Update existing `tests/cli/config-io.test.ts` or add new cases
  - Test: opencode.json has Anthropic provider, lite config does NOT → `hasAnthropic` stays true
  - Test: both sources have OpenAI → `hasOpenAI` is true
  - Test: neither source has Kimi → `hasKimi` is false
- [ ] Verify: `bun test tests/cli/config-io.test.ts`

### Task 2.4: M4 — Throttle `safe-writer` error logging
- [ ] **File:** `src/tracking/safe-writer.ts`
- [ ] Add a module-level `Set<string>` to track sessions that have already logged an error
- [ ] In `safeAppendRunEvent`, only `console.error` if the session ID is not in the set, then add it
- [ ] In `safeWriteRunSummary`, always log (summary writes are rare)
- [ ] Export a `resetErrorThrottle()` function for testing
- [ ] **Test:** `tests/tracking/safe-writer-throttle.test.ts`
  - Test: first error for a session logs to console
  - Test: second error for same session is silent
  - Test: `resetErrorThrottle` allows logging again
- [ ] Verify: `bun test tests/tracking/safe-writer-throttle.test.ts`

### Task 2.5: M5 — Fix `crossSpawn` stream collector race condition
- [ ] **File:** `src/utils/compat.ts`
- [ ] Rewrite `collectStream` to cache the result when the stream ends:
  ```ts
  function collectStream(stream): () => Promise<string> {
    if (!stream) return () => Promise.resolve('');
    const chunks: Buffer[] = [];
    let settled: Promise<string> | null = null;
    const done = new Promise<string>((resolve, reject) => {
      stream.on('data', (chunk) => chunks.push(chunk));
      stream.on('end', () => {
        const result = Buffer.concat(chunks).toString('utf-8');
        settled = Promise.resolve(result);
        resolve(result);
      });
      stream.on('error', reject);
    });
    return () => settled ?? done;
  }
  ```
- [ ] **Test:** Update `tests/utils/compat.test.ts`
  - Test: calling `stdout()` after process exits returns correct data
  - Test: calling `stdout()` before process exits still resolves correctly
  - Test: calling `stdout()` twice returns same data
- [ ] Verify: `bun test tests/utils/compat.test.ts`

### Task 2.6: M6 — Remove dead code in `getLocaleForLanguage`
- [ ] **File:** `src/agents/loader.ts`
- [ ] Change `getLocaleForLanguage` signature to accept `lang: string` and validate it:
  ```ts
  export function getLocaleForLanguage(
    lang: string,
  ): Record<BuiltinAgentId, AgentLocale> {
    return LOCALES[lang as Language] ?? LOCALES['zh-CN'];
  }
  ```
- [ ] **Test:** Update `tests/agents/loader.test.ts`
  - Test: invalid language string falls back to zh-CN
  - Test: 'zh-CN' and 'en' return correct locales
- [ ] Verify: `bun test tests/agents/loader.test.ts`

### Task 2.7: M7 — Add `resetOpenCodePathCache` to system.ts
- [ ] **File:** `src/cli/system.ts`
- [ ] Export a `resetOpenCodePathCache()` function that sets `cachedOpenCodePath = null`
- [ ] **Test:** `tests/cli/system-cache.test.ts`
  - Test: after `resetOpenCodePathCache()`, next call to `resolveOpenCodePath()` re-resolves
- [ ] Verify: `bun test tests/cli/system-cache.test.ts`

### Task 2.8: M8 — Use `statSync` instead of `readFileSync` in legacy-detect
- [ ] **File:** `src/cli/legacy-detect.ts`
- [ ] Replace `readFileSync` with `statSync(fullPath).size` to get actual byte size
- [ ] Remove `readFileSync` from imports, add `statSync` if not already imported
- [ ] Update the docblock to clarify "size" is bytes, not characters
- [ ] **Test:** Update `tests/cli/legacy-detect.test.ts`
  - Verify `size` field reports file size in bytes
- [ ] Verify: `bun test tests/cli/legacy-detect.test.ts`

### Task 2.9: M9 — Remove dead `totalEvents` field or properly maintain it
- [ ] **File:** `src/tracking/types.ts`, `src/tracking/writer.ts`, `src/tracking/lifecycle.ts`
- [ ] Option chosen: **Remove `totalEvents` from `RunSummary`** to avoid false data promises (maintaining it per-append would require read-modify-write on every event, hurting performance for no MVP value)
- [ ] Remove `totalEvents` from `RunSummary` interface
- [ ] Remove `totalEvents: 0` from `createEmptyRunSummary`
- [ ] Remove `totalEvents: 0` from `endRunTracking` (if still present after C2 fix)
- [ ] Update all tests that reference `totalEvents`
- [ ] Verify: `bun test`

## Section 3: Verification

### Task 3.1: Full verification pass
- [ ] `bun run typecheck` — zero errors
- [ ] `bun test` — all tests pass (old + new)
- [ ] `bun run lint` — zero errors
- [ ] `bun run build` — successful
- [ ] Grep for any remaining references to removed fields/functions
- [ ] Commit all changes with message `fix: resolve C1-C3 + M1-M9 code review issues`
