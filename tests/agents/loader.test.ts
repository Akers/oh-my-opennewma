import { describe, expect, test } from 'bun:test';
import {
  getLocaleForLanguage,
  loadAgentLocale,
  loadAllLocales,
} from '../../src/agents/loader';
import { BUILTIN_AGENT_IDS } from '../../src/agents/types';

describe('getLocaleForLanguage', () => {
  test('returns zh-CN locale', () => {
    const locale = getLocaleForLanguage('zh-CN');
    expect(locale.orchestrator.displayName).toContain('Orchestrator');
  });

  test('returns en locale', () => {
    const locale = getLocaleForLanguage('en');
    expect(locale.orchestrator.displayName).toBe('Orchestrator');
  });

  test('falls back to zh-CN for unknown', () => {
    const locale = getLocaleForLanguage('fr' as 'zh-CN');
    expect(locale.orchestrator).toBeDefined();
  });
});

describe('loadAgentLocale', () => {
  test('loads zh-CN locale for orchestrator', () => {
    const entry = loadAgentLocale('orchestrator', 'zh-CN');
    expect(entry.displayName).toContain('Orchestrator');
    expect(entry.displayName).toContain('编排器');
  });

  test('loads en locale for oracle', () => {
    const entry = loadAgentLocale('oracle', 'en');
    expect(entry.displayName).toBe('Oracle');
    expect(entry.description).toContain('Senior technical advisor');
  });

  test('loads zh-CN locale for all agents', () => {
    for (const id of BUILTIN_AGENT_IDS) {
      const entry = loadAgentLocale(id, 'zh-CN');
      expect(entry).toBeDefined();
      expect(typeof entry.displayName).toBe('string');
    }
  });
});

describe('loadAllLocales', () => {
  test('returns all zh-CN entries', () => {
    const all = loadAllLocales('zh-CN');
    expect(Object.keys(all).length).toBe(BUILTIN_AGENT_IDS.length);
  });

  test('returns all en entries', () => {
    const all = loadAllLocales('en');
    expect(Object.keys(all).length).toBe(BUILTIN_AGENT_IDS.length);
  });
});
