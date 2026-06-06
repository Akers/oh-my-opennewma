import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { writeConfig } from '../../src/cli/config-io';

const TEST_DIR = join('/tmp', 'oh-my-opennewma-test-atomic-write');

beforeEach(() => {
  rmSync(TEST_DIR, { recursive: true, force: true });
  mkdirSync(TEST_DIR, { recursive: true });
});

afterEach(() => {
  rmSync(TEST_DIR, { recursive: true, force: true });
});

describe('atomicWriteJson (via writeConfig)', () => {
  test('writes valid JSON', () => {
    const targetPath = join(TEST_DIR, 'test.json');
    const config = { plugin: ['oh-my-opennewma'] };
    writeConfig(targetPath, config);

    const content = readFileSync(targetPath, 'utf-8');
    expect(JSON.parse(content)).toEqual(config);
  });

  test('does NOT create .bak files', () => {
    const targetPath = join(TEST_DIR, 'test.json');
    // Write once to create the file
    writeConfig(targetPath, { plugin: [] });
    // Write again — should NOT create .bak
    writeConfig(targetPath, { plugin: ['oh-my-opennewma'] });

    expect(existsSync(`${targetPath}.bak`)).toBe(false);
  });

  test('cleans up .tmp on failure', () => {
    const targetPath = join('/nonexistent-dir/deep/nested', 'test.json');
    try {
      writeConfig(targetPath, { plugin: [] });
    } catch {
      // Expected to fail
    }
    expect(existsSync(`${targetPath}.tmp`)).toBe(false);
  });

  test('overwrites existing file correctly', () => {
    const targetPath = join(TEST_DIR, 'test.json');
    writeConfig(targetPath, { plugin: ['first'] });
    writeConfig(targetPath, { plugin: ['second'] });

    const content = readFileSync(targetPath, 'utf-8');
    expect(JSON.parse(content).plugin).toEqual(['second']);
  });

  test('does NOT leave .tmp residue after successful write', () => {
    const targetPath = join(TEST_DIR, 'test.json');
    writeConfig(targetPath, { plugin: [] });
    expect(existsSync(`${targetPath}.tmp`)).toBe(false);
  });
});
