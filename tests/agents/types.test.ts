import { describe, expect, test } from 'bun:test';
import {
  AGENT_ALIASES,
  BUILTIN_AGENT_IDS,
  resolveAgentId,
} from '../../src/agents/types';

describe('BUILTIN_AGENT_IDS', () => {
  test('contains all expected agents', () => {
    expect(BUILTIN_AGENT_IDS).toContain('orchestrator');
    expect(BUILTIN_AGENT_IDS).toContain('explorer');
    expect(BUILTIN_AGENT_IDS).toContain('librarian');
    expect(BUILTIN_AGENT_IDS).toContain('oracle');
    expect(BUILTIN_AGENT_IDS).toContain('designer');
    expect(BUILTIN_AGENT_IDS).toContain('fixer');
    expect(BUILTIN_AGENT_IDS).toContain('observer');
  });

  test('all IDs are unique', () => {
    const set = new Set(BUILTIN_AGENT_IDS);
    expect(set.size).toBe(BUILTIN_AGENT_IDS.length);
  });
});

describe('AGENT_ALIASES', () => {
  test('has explore -> explorer alias', () => {
    expect(AGENT_ALIASES.explore).toBe('explorer');
  });
});

describe('resolveAgentId', () => {
  test('resolves known IDs directly', () => {
    expect(resolveAgentId('orchestrator')).toBe('orchestrator');
    expect(resolveAgentId('fixer')).toBe('fixer');
  });

  test('resolves aliases to canonical IDs', () => {
    expect(resolveAgentId('explore')).toBe('explorer');
  });

  test('returns null for unknown names', () => {
    expect(resolveAgentId('janitor')).toBeNull();
    expect(resolveAgentId('')).toBeNull();
  });
});
