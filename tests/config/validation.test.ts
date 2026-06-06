import { describe, expect, test } from 'bun:test';
import { validateConfig } from '../../src/config/validation';

describe('validateConfig', () => {
  test('validates empty config successfully', () => {
    const result = validateConfig({});
    expect(result.valid).toBe(true);
    expect(result.config).not.toBeNull();
    expect(result.issues).toEqual([]);
  });

  test('validates full config successfully', () => {
    const result = validateConfig({
      language: 'en',
      codegraph: { enabled: false },
      runTracking: { enabled: true },
    });
    expect(result.valid).toBe(true);
    expect(result.config?.language).toBe('en');
  });

  test('returns Chinese error message for invalid language', () => {
    const result = validateConfig({ language: 'fr' });
    expect(result.valid).toBe(false);
    expect(result.config).toBeNull();
    expect(result.issues.length).toBeGreaterThan(0);
    expect(result.issues[0].message).toContain('语言设置');
  });

  test('returns issues for invalid config', () => {
    const result = validateConfig({
      language: 'invalid',
      codegraph: { enabled: 'not-a-boolean' },
    });
    expect(result.valid).toBe(false);
    expect(result.issues.length).toBeGreaterThanOrEqual(1);
  });

  test('validates language zh-CN', () => {
    const result = validateConfig({ language: 'zh-CN' });
    expect(result.valid).toBe(true);
  });

  test('validates language en', () => {
    const result = validateConfig({ language: 'en' });
    expect(result.valid).toBe(true);
  });

  test('issues have field and message', () => {
    const result = validateConfig({ language: 'xx' });
    expect(result.valid).toBe(false);
    if (!result.valid) {
      for (const issue of result.issues) {
        expect(typeof issue.field).toBe('string');
        expect(typeof issue.message).toBe('string');
        expect(issue.message.length).toBeGreaterThan(0);
      }
    }
  });
});
