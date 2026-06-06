import { describe, expect, test } from 'bun:test';
import { en } from '../../../src/agents/locales/en';
import { BUILTIN_AGENT_IDS } from '../../../src/agents/types';

describe('en locale', () => {
  test('has entries for all built-in agent IDs', () => {
    for (const id of BUILTIN_AGENT_IDS) {
      expect(en[id]).toBeDefined();
    }
  });

  test('each entry has displayName and description', () => {
    for (const id of BUILTIN_AGENT_IDS) {
      const entry = en[id];
      expect(typeof entry.displayName).toBe('string');
      expect(entry.displayName.length).toBeGreaterThan(0);
      expect(typeof entry.description).toBe('string');
      expect(entry.description.length).toBeGreaterThan(0);
    }
  });

  test('orchestrator display name is in English', () => {
    expect(en.orchestrator.displayName).toBe('Orchestrator');
  });
});
