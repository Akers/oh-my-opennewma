import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { getRunTrackingDir } from '../../src/cli/paths';
import type { TrackingContext } from '../../src/tracking/lifecycle';
import { endRunTracking } from '../../src/tracking/lifecycle';

const TEST_ROOT = join('/tmp', 'oh-my-opennewma-test-lifecycle-end');

beforeEach(() => {
  rmSync(TEST_ROOT, { recursive: true, force: true });
  mkdirSync(TEST_ROOT, { recursive: true });
});

afterEach(() => {
  rmSync(TEST_ROOT, { recursive: true, force: true });
});

function writeExistingRun(sessionId: string, summary: Record<string, unknown>) {
  const runDir = getRunTrackingDir(TEST_ROOT);
  const sessionDir = join(runDir, sessionId);
  mkdirSync(sessionDir, { recursive: true });
  writeFileSync(
    join(sessionDir, 'run.json'),
    `${JSON.stringify(summary, null, 2)}\n`,
    'utf-8',
  );
}

function readRunJson(sessionId: string): Record<string, unknown> {
  const runDir = getRunTrackingDir(TEST_ROOT);
  const content = readFileSync(join(runDir, sessionId, 'run.json'), 'utf-8');
  return JSON.parse(content);
}

describe('endRunTracking', () => {
  test('preserves startedAt from existing run.json', () => {
    const sessionId = 'test-session-1';
    const originalStartedAt = '2026-06-06T00:00:00.000Z';
    writeExistingRun(sessionId, {
      sessionId,
      startedAt: originalStartedAt,
      agent: 'orchestrator',
      status: 'running',
    });

    const ctx: TrackingContext = {
      projectRoot: TEST_ROOT,
      sessionId,
      agent: 'orchestrator',
    };

    const result = endRunTracking(ctx, 'success');
    expect(result).toBe(true);

    const run = readRunJson(sessionId);
    expect(run.startedAt).toBe(originalStartedAt);
    expect(run.status).toBe('success');
    expect(run.endedAt).toBeDefined();
    expect(run.agent).toBe('orchestrator');
  });

  test('sets startedAt to now when run.json does not exist', () => {
    const sessionId = 'test-session-2';
    const ctx: TrackingContext = {
      projectRoot: TEST_ROOT,
      sessionId,
      agent: 'explorer',
    };

    endRunTracking(ctx, 'interrupted');

    const run = readRunJson(sessionId);
    expect(run.startedAt).not.toBe('');
    expect(run.status).toBe('interrupted');
    expect(run.agent).toBe('explorer');
  });

  test('preserves model from existing run', () => {
    const sessionId = 'test-session-3';
    writeExistingRun(sessionId, {
      sessionId,
      startedAt: '2026-06-06T00:00:00.000Z',
      agent: 'fixer',
      model: 'gpt-5.5',
      status: 'running',
    });

    const ctx: TrackingContext = {
      projectRoot: TEST_ROOT,
      sessionId,
      agent: 'fixer',
    };

    endRunTracking(ctx, 'error');
    const run = readRunJson(sessionId);
    expect(run.model).toBe('gpt-5.5');
    expect(run.status).toBe('error');
  });
});
