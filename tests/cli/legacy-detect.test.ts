import { describe, expect, test } from 'bun:test';
import { detectLegacyConfig } from '../../src/cli/legacy-detect';

describe('detectLegacyConfig', () => {
  test('returns structured result type', () => {
    const result = detectLegacyConfig();

    expect(result).toHaveProperty('found');
    expect(result).toHaveProperty('path');
    expect(result).toHaveProperty('size');
    expect(typeof result.found).toBe('boolean');

    if (result.found) {
      expect(typeof result.path).toBe('string');
      expect(typeof result.size).toBe('number');
      expect(result.size).toBeGreaterThanOrEqual(0);
    } else {
      expect(result.path).toBeNull();
      expect(result.size).toBe(0);
    }
  });

  test('result shape is consistent', () => {
    const result = detectLegacyConfig();
    expect(result.found === true || result.found === false).toBe(true);
    expect(result.path === null || typeof result.path === 'string').toBe(true);
    expect(typeof result.size).toBe('number');
  });
});
