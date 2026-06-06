import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { createEmptyRunSummary } from '../../src/tracking/types';
import {
  appendRunEvent,
  ensureRunDir,
  writeRunSummary,
} from '../../src/tracking/writer';

const TEST_ROOT = join(
  require('node:os').tmpdir(),
  `test-oh-my-opennewma-${Date.now()}`,
);

beforeAll(() => {
  // Will be created by ensureRunDir
});

afterAll(() => {
  try {
    rmSync(TEST_ROOT, { recursive: true });
  } catch {}
});

describe('ensureRunDir', () => {
  test('creates directory structure', () => {
    const dir = ensureRunDir(TEST_ROOT);
    expect(existsSync(dir)).toBe(true);
    expect(dir).toContain('.oh-my-opennewma');
  });
});

describe('writeRunSummary', () => {
  test('writes summary to run.json', () => {
    const summary = createEmptyRunSummary('test-session', 'orchestrator');
    const path = writeRunSummary(TEST_ROOT, 'test-session', summary);
    expect(existsSync(path)).toBe(true);
    const content = JSON.parse(readFileSync(path, 'utf-8'));
    expect(content.sessionId).toBe('test-session');
  });

  test('overwrites existing summary', () => {
    const summary = {
      ...createEmptyRunSummary('test-session', 'orchestrator'),
      status: 'success' as const,
    };
    const path = writeRunSummary(TEST_ROOT, 'test-session', summary);
    const content = JSON.parse(readFileSync(path, 'utf-8'));
    expect(content.status).toBe('success');
  });
});

describe('appendRunEvent', () => {
  test('appends event to events.jsonl', () => {
    const path = appendRunEvent(TEST_ROOT, 'test-session', {
      timestamp: new Date().toISOString(),
      type: 'message',
      payload: { text: 'hello' },
    });
    expect(existsSync(path)).toBe(true);
    const content = readFileSync(path, 'utf-8');
    const lines = content.trim().split('\n');
    expect(lines.length).toBeGreaterThanOrEqual(1);
    const parsed = JSON.parse(lines[lines.length - 1]);
    expect(parsed.type).toBe('message');
  });
});
