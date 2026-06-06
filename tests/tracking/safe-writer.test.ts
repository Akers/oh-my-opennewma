import { afterAll, describe, expect, test } from 'bun:test';
import { rmSync } from 'node:fs';
import { join } from 'node:path';
import {
  safeAppendRunEvent,
  safeWriteRunSummary,
} from '../../src/tracking/safe-writer';
import { createEmptyRunSummary } from '../../src/tracking/types';

const TEST_ROOT = join(
  require('node:os').tmpdir(),
  `test-safe-writer-${Date.now()}`,
);

afterAll(() => {
  try {
    rmSync(TEST_ROOT, { recursive: true });
  } catch {}
});

describe('safeWriteRunSummary', () => {
  test('returns true on success', () => {
    const summary = createEmptyRunSummary('safe-session', 'orchestrator');
    const result = safeWriteRunSummary(TEST_ROOT, 'safe-session', summary);
    expect(result).toBe(true);
  });

  test('returns false with invalid path (no crash)', () => {
    const result = safeWriteRunSummary(
      '/dev/null/nonexistent/path',
      'session',
      createEmptyRunSummary('s', 'fixer'),
    );
    expect(result).toBe(false);
  });
});

describe('safeAppendRunEvent', () => {
  test('returns true on success', () => {
    const result = safeAppendRunEvent(TEST_ROOT, 'safe-session', {
      timestamp: new Date().toISOString(),
      type: 'tool_call',
      payload: {},
    });
    expect(result).toBe(true);
  });

  test('returns false with invalid path (no crash)', () => {
    const result = safeAppendRunEvent('/dev/null/nonexistent/path', 'session', {
      timestamp: new Date().toISOString(),
      type: 'error',
      payload: {},
    });
    expect(result).toBe(false);
  });
});
