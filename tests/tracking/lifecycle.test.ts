import { afterAll, describe, expect, test } from 'bun:test';
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import {
  endRunTracking,
  startRunTracking,
  trackEvent,
} from '../../src/tracking/lifecycle';

const TEST_ROOT = join(
  require('node:os').tmpdir(),
  `test-lifecycle-${Date.now()}`,
);

const CTX = {
  projectRoot: TEST_ROOT,
  sessionId: 'lifecycle-session',
  agent: 'orchestrator',
  model: 'openai/gpt-4',
};

afterAll(() => {
  try {
    rmSync(TEST_ROOT, { recursive: true });
  } catch {}
});

describe('startRunTracking', () => {
  test('returns true on success', () => {
    const result = startRunTracking(TEST_ROOT, CTX.sessionId, CTX.agent);
    expect(result).toBe(true);
  });

  test('creates run.json file', () => {
    const runPath = join(
      TEST_ROOT,
      '.oh-my-opennewma',
      'runs',
      CTX.sessionId,
      'run.json',
    );
    expect(existsSync(runPath)).toBe(true);
    const content = JSON.parse(readFileSync(runPath, 'utf-8'));
    expect(content.sessionId).toBe(CTX.sessionId);
    expect(content.agent).toBe(CTX.agent);
  });
});

describe('trackEvent', () => {
  test('returns true on success', () => {
    const result = trackEvent(CTX, 'message', { text: 'hello' });
    expect(result).toBe(true);
  });

  test('creates events.jsonl file', () => {
    const eventsPath = join(
      TEST_ROOT,
      '.oh-my-opennewma',
      'runs',
      CTX.sessionId,
      'events.jsonl',
    );
    expect(existsSync(eventsPath)).toBe(true);
  });
});

describe('endRunTracking', () => {
  test('marks run as completed', () => {
    const result = endRunTracking(CTX, 'success');
    expect(result).toBe(true);
  });
});
