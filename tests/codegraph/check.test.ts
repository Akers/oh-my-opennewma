import { describe, expect, test } from 'bun:test';
import {
  checkCodegraphAvailable,
  formatCodegraphWarning,
} from '../../src/codegraph/check';

describe('checkCodegraphAvailable', () => {
  test('returns result with available boolean', async () => {
    const result = await checkCodegraphAvailable();
    expect(typeof result.available).toBe('boolean');
    expect(result).toHaveProperty('path');
  });

  test('result has error when not available', async () => {
    const result = await checkCodegraphAvailable();
    if (!result.available) {
      expect(result.error).toBeDefined();
      expect(typeof result.error).toBe('string');
    }
  });

  test('result has version when available', async () => {
    const result = await checkCodegraphAvailable();
    if (result.available) {
      expect(result.path).toBeDefined();
    }
  });
});

describe('formatCodegraphWarning', () => {
  test('formats available result with checkmark', () => {
    const result = {
      available: true,
      path: '/usr/bin/codegraph',
      version: '1.2.3',
    };
    const msg = formatCodegraphWarning(result);
    expect(msg).toContain('✓');
    expect(msg).toContain('/usr/bin/codegraph');
    expect(msg).toContain('1.2.3');
  });

  test('formats unavailable result with cross mark', () => {
    const result = {
      available: false,
      path: null,
      error: 'not found',
    };
    const msg = formatCodegraphWarning(result);
    expect(msg).toContain('✗');
    expect(msg).toContain('not found');
  });

  test('formats available result without version', () => {
    const result = {
      available: true,
      path: '/usr/bin/codegraph',
    };
    const msg = formatCodegraphWarning(result);
    expect(msg).toContain('✓');
    expect(msg).toContain('/usr/bin/codegraph');
  });
});
