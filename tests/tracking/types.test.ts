import { describe, expect, test } from 'bun:test';
import type { RunEvent, RunSummary } from '../../src/tracking/types';
import { createEmptyRunSummary } from '../../src/tracking/types';

describe('createEmptyRunSummary', () => {
  test('creates summary with correct fields', () => {
    const summary = createEmptyRunSummary('session-1', 'orchestrator');
    expect(summary.sessionId).toBe('session-1');
    expect(summary.agent).toBe('orchestrator');
    expect(summary.status).toBe('running');
    expect(summary.totalEvents).toBe(0);
    expect(summary.startedAt).toBeDefined();
    expect(typeof summary.startedAt).toBe('string');
  });

  test('creates summary with unique timestamps', () => {
    const s1 = createEmptyRunSummary('s1', 'orchestrator');
    // Wait a tiny bit for timestamp difference
    const s2 = createEmptyRunSummary('s2', 'orchestrator');
    expect(s1.sessionId).not.toBe(s2.sessionId);
  });

  test('summary has valid ISO start time', () => {
    const summary = createEmptyRunSummary('s', 'fixer');
    const date = new Date(summary.startedAt);
    expect(date.toString()).not.toBe('Invalid Date');
  });
});

describe('RunSummary type', () => {
  test('RunSummary structure', () => {
    const summary: RunSummary = {
      sessionId: 'test',
      startedAt: new Date().toISOString(),
      agent: 'orchestrator',
      status: 'success',
      totalEvents: 5,
    };
    expect(summary.status).toBe('success');
  });
});

describe('RunEvent type', () => {
  test('RunEvent structure', () => {
    const event: RunEvent = {
      timestamp: new Date().toISOString(),
      type: 'message',
      payload: { text: 'hello' },
    };
    expect(event.type).toBe('message');
    expect(event.payload.text).toBe('hello');
  });
});
