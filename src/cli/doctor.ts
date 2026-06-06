import * as fs from 'node:fs';
import {
  type CodegraphCheckResult,
  checkCodegraphAvailable,
  formatCodegraphWarning,
} from '../codegraph/check';
import { stripJsonComments } from './config-io';
import { detectLegacyConfig, type LegacyConfigResult } from './legacy-detect';
import { getExistingConfigPath, getExistingLiteConfigPath } from './paths';

export type DoctorArgs = {
  json?: boolean;
  error?: string;
  help?: boolean;
};

export function parseDoctorArgs(args: string[]): DoctorArgs {
  const result: DoctorArgs = {};

  for (const arg of args) {
    if (arg === '--json') {
      result.json = true;
    } else if (arg === '--help' || arg === '-h') {
      result.help = true;
    } else {
      result.error ??= `Unknown doctor option: ${arg}`;
    }
  }

  return result;
}

export type ConfigCheckResult = {
  scope: 'user' | 'lite';
  path: string | null;
  exists: boolean;
  ok: boolean;
  error?: {
    kind: 'invalid-json' | 'read-error';
    message: string;
  };
};

export type DoctorResult = {
  ok: boolean;
  project: string;
  configs: ConfigCheckResult[];
  legacy?: LegacyConfigResult;
  codegraph?: CodegraphCheckResult;
};

function checkConfigFile(
  scope: 'user' | 'lite',
  configPath: string | null,
): ConfigCheckResult {
  if (configPath === null) {
    return { scope, path: null, exists: false, ok: true };
  }

  try {
    const stat = fs.statSync(configPath);

    if (stat.size === 0) {
      return {
        scope,
        path: configPath,
        exists: true,
        ok: false,
        error: {
          kind: 'invalid-json',
          message: 'Empty file is not valid JSON',
        },
      };
    }

    const content = fs.readFileSync(configPath, 'utf-8');
    JSON.parse(stripJsonComments(content));

    return {
      scope,
      path: configPath,
      exists: true,
      ok: true,
    };
  } catch (err) {
    if (err instanceof SyntaxError) {
      return {
        scope,
        path: configPath,
        exists: true,
        ok: false,
        error: {
          kind: 'invalid-json',
          message: err.message,
        },
      };
    }

    return {
      scope,
      path: configPath,
      exists: true,
      ok: false,
      error: {
        kind: 'read-error',
        message: err instanceof Error ? err.message : String(err),
      },
    };
  }
}

export async function runDoctorCheck(cwd: string): Promise<DoctorResult> {
  const userConfigPath = getExistingConfigPath();
  const liteConfigPath = getExistingLiteConfigPath();

  const userCheck = checkConfigFile('user', userConfigPath);
  const liteCheck = checkConfigFile('lite', liteConfigPath);

  const configs = [userCheck, liteCheck];
  const legacy = detectLegacyConfig();
  const codegraph = await checkCodegraphAvailable();

  return {
    ok: configs.every((c) => c.ok) && codegraph.available,
    project: cwd,
    configs,
    legacy,
    codegraph,
  };
}

export function formatHumanDoctorResult(result: DoctorResult): string {
  const lines: string[] = [];

  lines.push(`Project: ${result.project}`);
  lines.push('');

  for (const config of result.configs) {
    if (config.path === null) {
      lines.push(`[${config.scope}] No config file found`);
    } else {
      const status = config.ok ? '✓' : '✗';
      lines.push(`[${config.scope}] ${config.path} ${status}`);

      if (!config.ok && config.error) {
        if (config.error.kind === 'invalid-json') {
          lines.push(`  Invalid JSON: ${config.error.message}`);
        } else if (config.error.kind === 'read-error') {
          lines.push(`  Read error: ${config.error.message}`);
        }
      }
    }
  }

  if (result.legacy?.found) {
    lines.push('');
    lines.push(`⚠  Legacy omo-slim config found: ${result.legacy.path}`);
    lines.push(
      `   Size: ${result.legacy.size} bytes. Consider migrating to oh-my-opennewma.json.`,
    );
  }

  if (result.codegraph) {
    lines.push('');
    lines.push(formatCodegraphWarning(result.codegraph));
  }

  return lines.join('\n');
}

export function formatJsonDoctorResult(result: DoctorResult): string {
  return JSON.stringify(result, null, 2);
}

export async function doctor(args: DoctorArgs): Promise<number> {
  if (args.help) {
    console.log(`Usage: oh-my-opennewma doctor [OPTIONS]

Options:
  --json              Print diagnostics as JSON
  -h, --help          Show this help message`);
    return 0;
  }

  if (args.error) {
    console.error(args.error);
    return 1;
  }

  const result = await runDoctorCheck(process.cwd());

  if (args.json) {
    console.log(formatJsonDoctorResult(result));
  } else {
    console.log(formatHumanDoctorResult(result));
  }

  return result.ok ? 0 : 1;
}
