import { accessSync, constants } from 'node:fs';
import { join } from 'node:path';

export interface CodegraphCheckResult {
  available: boolean;
  path: string | null;
  version?: string;
  error?: string;
}

/**
 * Check whether codegraph is available on the system.
 *
 * Checks common install locations:
 * 1. PATH (e.g., `codegraph` command)
 * 2. Common install directories
 */
export async function checkCodegraphAvailable(
  customPath?: string,
): Promise<CodegraphCheckResult> {
  const locations = customPath ? [customPath] : guessCodegraphPaths();

  for (const loc of locations) {
    try {
      accessSync(loc, constants.X_OK);
      const version = await getCodegraphVersion(loc);
      return { available: true, path: loc, version };
    } catch {
      // Not found at this location — try next
    }
  }

  return {
    available: false,
    path: null,
    error: 'codegraph not found in PATH or common install locations',
  };
}

/**
 * Return human-readable warning text for missing codegraph.
 */
export function formatCodegraphWarning(result: CodegraphCheckResult): string {
  if (result.available) {
    return `✓ codegraph available: ${result.path}${
      result.version ? ` (${result.version})` : ''
    }`;
  }

  return `✗ codegraph not found.
   Install: npm install -g @modelide/codegraph
   Doc: https://github.com/modelide/codegraph`;
}

/**
 * Guess common codegraph binary locations.
 */
function guessCodegraphPaths(): string[] {
  const paths: string[] = ['codegraph'];

  if (process.env.HOME) {
    paths.push(join(process.env.HOME, '.local', 'bin', 'codegraph'));
    paths.push(join(process.env.HOME, '.bun', 'bin', 'codegraph'));
    paths.push(join(process.env.HOME, '.npm-global', 'bin', 'codegraph'));
  }

  if (process.platform === 'linux') {
    paths.push('/usr/local/bin/codegraph');
    paths.push('/usr/bin/codegraph');
  } else if (process.platform === 'darwin') {
    paths.push('/opt/homebrew/bin/codegraph');
  }

  return paths;
}

/**
 * Try to get codegraph version string.
 */
async function getCodegraphVersion(
  binaryPath: string,
): Promise<string | undefined> {
  try {
    // Dynamic import compat for Bun
    const { spawnSync } = await import('node:child_process');
    const result = spawnSync(binaryPath, ['--version'], {
      encoding: 'utf-8',
      timeout: 5000,
    });
    if (result.status === 0 && result.stdout) {
      return result.stdout.trim();
    }
  } catch {
    // Version check failed — not critical
  }
  return undefined;
}
