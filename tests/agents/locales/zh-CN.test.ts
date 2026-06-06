import { describe, expect, test } from 'bun:test';
import { zhCN } from '../../../src/agents/locales/zh-CN';
import { BUILTIN_AGENT_IDS } from '../../../src/agents/types';

describe('zh-CN locale', () => {
  test('has entries for all built-in agent IDs', () => {
    for (const id of BUILTIN_AGENT_IDS) {
      expect(zhCN[id]).toBeDefined();
    }
  });

  test('each entry has displayName and description', () => {
    for (const id of BUILTIN_AGENT_IDS) {
      const entry = zhCN[id];
      expect(typeof entry.displayName).toBe('string');
      expect(entry.displayName.length).toBeGreaterThan(0);
      expect(typeof entry.description).toBe('string');
      expect(entry.description.length).toBeGreaterThan(0);
    }
  });

  test('display names contain Chinese characters', () => {
    for (const id of BUILTIN_AGENT_IDS) {
      const name = zhCN[id].displayName;
      expect(name).toMatch(/[\u4e00-\u9fff]/);
    }
  });
});
