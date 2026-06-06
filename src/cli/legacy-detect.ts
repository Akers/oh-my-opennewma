import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { getConfigDir } from './paths';

export interface LegacyConfigResult {
  found: boolean;
  path: string | null;
  size: number;
}

const LEGACY_FILENAMES = [
  'oh-my-opencode-slim.json',
  'oh-my-opencode-slim.jsonc',
];

/**
 * Detect legacy omo-slim configuration files.
 *
 * Checks the OpenCode config directory for oh-my-opencode-slim.json
 * and oh-my-opencode-slim.jsonc. Does NOT parse them — just detects
 * their presence for migration warnings.
 */
export function detectLegacyConfig(): LegacyConfigResult {
  const configDir = getConfigDir();

  for (const filename of LEGACY_FILENAMES) {
    const fullPath = join(configDir, filename);

    try {
      if (existsSync(fullPath)) {
        const content = readFileSync(fullPath, 'utf-8');
        return { found: true, path: fullPath, size: content.length };
      }
    } catch {
      // File doesn't exist or can't be read
    }
  }

  return { found: false, path: null, size: 0 };
}
