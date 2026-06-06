import { describe, expect, test } from 'bun:test';
import {
  getLocaleForLanguage,
  loadAgentLocale,
  loadAllLocales,
} from '../../src/agents/loader';
import { BUILTIN_AGENT_IDS, resolveAgentId } from '../../src/agents/types';

describe('Bilingual Agents Integration', () => {
  test('full startup flow with zh-CN', () => {
    const lang = 'zh-CN' as const;
    const locales = loadAllLocales(lang);

    for (const id of BUILTIN_AGENT_IDS) {
      const locale = locales[id];
      expect(locale).toBeDefined();
      expect(locale.displayName.length).toBeGreaterThan(0);
      expect(locale.description.length).toBeGreaterThan(0);
    }
  });

  test('full startup flow with en', () => {
    const lang = 'en' as const;
    const locales = loadAllLocales(lang);

    for (const id of BUILTIN_AGENT_IDS) {
      const locale = locales[id];
      expect(locale).toBeDefined();
      expect(locale.displayName.length).toBeGreaterThan(0);
      expect(locale.description.length).toBeGreaterThan(0);
    }
  });

  test('alias resolution works with locales', () => {
    const resolved = resolveAgentId('explore');
    expect(resolved).toBe('explorer');
    if (!resolved) throw new Error('unreachable');

    const locale = loadAgentLocale(resolved, 'zh-CN');
    expect(locale.displayName).toContain('Explorer');
    expect(locale.displayName).toContain('探索器');
  });

  test('all zh-CN display names contain Chinese', () => {
    const locales = getLocaleForLanguage('zh-CN');
    for (const id of BUILTIN_AGENT_IDS) {
      expect(locales[id].displayName).toMatch(/[\u4e00-\u9fff]/);
    }
  });

  test('all en display names are ASCII-only', () => {
    const locales = getLocaleForLanguage('en');
    for (const id of BUILTIN_AGENT_IDS) {
      expect(locales[id].displayName).not.toMatch(/[\u4e00-\u9fff]/);
    }
  });
});
