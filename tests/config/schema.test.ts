import { describe, expect, test } from 'bun:test';
import {
  PluginConfigSchema,
  parsePluginConfig,
  safeParsePluginConfig,
} from '../../src/config/schema';

describe('PluginConfigSchema', () => {
  test('accepts empty config with defaults', () => {
    const result = PluginConfigSchema.safeParse({});
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.language).toBe('zh-CN');
      expect(result.data.codegraph.enabled).toBe(true);
      expect(result.data.runTracking.enabled).toBe(true);
    }
  });

  test('accepts full config', () => {
    const result = PluginConfigSchema.safeParse({
      language: 'en',
      codegraph: { enabled: false },
      runTracking: { enabled: true, dir: '.custom-runs' },
    });
    expect(result.success).toBe(true);
  });

  test('rejects invalid language', () => {
    const result = PluginConfigSchema.safeParse({ language: 'fr' });
    expect(result.success).toBe(false);
  });

  test('zh-CN is valid language', () => {
    const result = PluginConfigSchema.safeParse({ language: 'zh-CN' });
    expect(result.success).toBe(true);
  });

  test('en is valid language', () => {
    const result = PluginConfigSchema.safeParse({ language: 'en' });
    expect(result.success).toBe(true);
  });

  test('codegraph defaults to enabled', () => {
    const result = PluginConfigSchema.safeParse({});
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.codegraph.enabled).toBe(true);
    }
  });

  test('runTracking defaults to enabled', () => {
    const result = PluginConfigSchema.safeParse({});
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.runTracking.enabled).toBe(true);
    }
  });
});

describe('parsePluginConfig', () => {
  test('parses valid config', () => {
    const config = parsePluginConfig({ language: 'en' });
    expect(config.language).toBe('en');
  });

  test('throws on invalid config', () => {
    expect(() => parsePluginConfig({ language: 'invalid' })).toThrow();
  });
});

describe('safeParsePluginConfig', () => {
  test('returns success for valid config', () => {
    const result = safeParsePluginConfig({});
    expect(result.success).toBe(true);
  });

  test('returns error for invalid config', () => {
    const result = safeParsePluginConfig({ language: 'fr' });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.length).toBeGreaterThan(0);
    }
  });
});
