import {
  closeSync,
  existsSync,
  fsyncSync,
  openSync,
  readFileSync,
  renameSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { ensureConfigDir, getExistingConfigPath, getLiteConfig } from './paths';
import { generateLiteConfig } from './providers';
import type {
  ConfigMergeResult,
  DetectedConfig,
  InstallConfig,
  OpenCodeConfig,
} from './types';

const PACKAGE_NAME = 'oh-my-opennewma';

function isString(value: unknown): value is string {
  return typeof value === 'string';
}

function getPlugins(config: OpenCodeConfig): unknown[] {
  return Array.isArray(config.plugin) ? config.plugin : [];
}

function getPluginEntries(config: OpenCodeConfig): string[] {
  return getPlugins(config).filter(isString);
}

function getPluginSpec(entry: unknown): string | undefined {
  if (isString(entry)) return entry;
  if (!Array.isArray(entry)) return undefined;

  const spec = entry[0];
  return isString(spec) ? spec : undefined;
}

function isPluginEntry(entry: string): boolean {
  return entry === PACKAGE_NAME || entry.startsWith(`${PACKAGE_NAME}@`);
}

function isMatchingPluginEntry(entry: unknown): boolean {
  const spec = getPluginSpec(entry);
  return spec ? isPluginEntry(spec) : false;
}

function getPluginEntry(): string {
  return PACKAGE_NAME;
}

/**
 * Strip JSON comments (single-line // and multi-line) and trailing commas
 * for JSONC support. Uses a character-level state machine to correctly
 * handle escaped quotes and backslashes inside string literals.
 * Trailing comma removal is done in the same pass, respecting strings.
 */
export function stripJsonComments(json: string): string {
  let result = '';
  let i = 0;
  const len = json.length;

  while (i < len) {
    const ch = json[i];

    // String literal — copy verbatim (including escape sequences)
    if (ch === '"') {
      result += ch;
      i++;
      while (i < len) {
        const strCh = json[i];
        result += strCh;
        if (strCh === '\\' && i + 1 < len) {
          i++;
          result += json[i];
          i++;
          continue;
        }
        if (strCh === '"') {
          i++;
          break;
        }
        i++;
      }
      continue;
    }

    // Single-line comment — skip until newline
    if (ch === '/' && i + 1 < len && json[i + 1] === '/') {
      i += 2;
      while (i < len && json[i] !== '\n') {
        i++;
      }
      continue;
    }

    // Multi-line comment — skip until */
    if (ch === '/' && i + 1 < len && json[i + 1] === '*') {
      i += 2;
      while (i < len) {
        if (json[i] === '*' && i + 1 < len && json[i + 1] === '/') {
          i += 2;
          break;
        }
        i++;
      }
      continue;
    }

    result += ch;
    i++;
  }

  // Remove trailing commas before } or ] (outside strings)
  // Second pass with string awareness
  let cleaned = '';
  let j = 0;
  while (j < result.length) {
    const c = result[j];

    // Skip over string literals in second pass too
    if (c === '"') {
      cleaned += c;
      j++;
      while (j < result.length) {
        cleaned += result[j];
        if (result[j] === '\\' && j + 1 < result.length) {
          j++;
          cleaned += result[j];
          j++;
          continue;
        }
        if (result[j] === '"') {
          j++;
          break;
        }
        j++;
      }
      continue;
    }

    if (c === ',') {
      // Look ahead for } or ], skipping whitespace
      let k = j + 1;
      while (k < result.length && /\s/.test(result[k])) k++;
      if (k < result.length && (result[k] === '}' || result[k] === ']')) {
        j++; // skip the trailing comma
        continue;
      }
    }

    cleaned += c;
    j++;
  }

  return cleaned;
}

/**
 * Write JSON to a file atomically using tmp + fsync + rename.
 * Cleans up tmp on failure. Does NOT create backup files.
 */
function atomicWriteJson(filePath: string, data: unknown): void {
  const tmpPath = `${filePath}.tmp`;
  const content = `${JSON.stringify(data, null, 2)}\n`;
  try {
    const fd = openSync(tmpPath, 'w');
    try {
      writeFileSync(fd, content);
      fsyncSync(fd);
    } finally {
      closeSync(fd);
    }
    renameSync(tmpPath, filePath);
  } catch (err) {
    try {
      unlinkSync(tmpPath);
    } catch {
      // ignore cleanup failure
    }
    throw err;
  }
}

export function parseConfigFile(path: string): {
  config: OpenCodeConfig | null;
  error?: string;
  exists: boolean;
} {
  try {
    if (!existsSync(path)) return { config: null, exists: false };
    const stat = statSync(path);
    if (stat.size === 0) return { config: null, exists: true };
    const content = readFileSync(path, 'utf-8');
    if (content.trim().length === 0) return { config: null, exists: true };
    return {
      config: JSON.parse(stripJsonComments(content)) as OpenCodeConfig,
      exists: true,
    };
  } catch (err) {
    return { config: null, error: String(err), exists: true };
  }
}

export function parseConfig(path: string): {
  config: OpenCodeConfig | null;
  error?: string;
} {
  const result = parseConfigFile(path);
  if (result.config || result.error || result.exists) return result;

  // Only try .jsonc if .json truly does not exist
  if (path.endsWith('.json')) {
    const jsoncPath = path.replace(/\.json$/, '.jsonc');
    return parseConfigFile(jsoncPath);
  }
  return { config: null };
}

/**
 * Write config to file atomically.
 */
export function writeConfig(configPath: string, config: OpenCodeConfig): void {
  atomicWriteJson(configPath, config);
}

export async function addPluginToOpenCodeConfig(): Promise<ConfigMergeResult> {
  const configPath = getExistingConfigPath();

  try {
    ensureConfigDir();
  } catch (err) {
    return {
      success: false,
      configPath,
      error: `Failed to create config directory: ${err}`,
    };
  }

  try {
    const { config: parsedConfig, error } = parseConfig(configPath);
    if (error) {
      return {
        success: false,
        configPath,
        error: `Failed to parse config: ${error}`,
      };
    }
    const config = parsedConfig ?? {};
    const plugins = getPlugins(config);

    const pluginEntry = getPluginEntry();

    // Remove existing oh-my-opennewma entries
    const filteredPlugins = plugins.filter(
      (plugin) => !isMatchingPluginEntry(plugin),
    );

    // Add fresh entry
    filteredPlugins.push(pluginEntry);
    config.plugin = filteredPlugins;

    writeConfig(configPath, config);
    return { success: true, configPath };
  } catch (err) {
    return {
      success: false,
      configPath,
      error: `Failed to update opencode config: ${err}`,
    };
  }
}

export function writeLiteConfig(
  installConfig: InstallConfig,
  targetPath?: string,
): ConfigMergeResult {
  const configPath = targetPath ?? getLiteConfig();

  try {
    ensureConfigDir();
    const config = generateLiteConfig(installConfig);
    atomicWriteJson(configPath, config);
    return { success: true, configPath };
  } catch (err) {
    return {
      success: false,
      configPath,
      error: `Failed to write lite config: ${err}`,
    };
  }
}

export function detectCurrentConfig(): DetectedConfig {
  const result: DetectedConfig = {
    isInstalled: false,
    hasKimi: false,
    hasOpenAI: false,
    hasAnthropic: false,
    hasCopilot: false,
    hasZaiPlan: false,
    hasAntigravity: false,
    hasOpencodeZen: false,
    hasTmux: false,
  };

  const { config } = parseConfig(getExistingConfigPath());
  if (!config) return result;

  const plugins = getPluginEntries(config);
  result.isInstalled = plugins.some((p) => isPluginEntry(p));

  // Check for providers
  const providers = config.provider as Record<string, unknown> | undefined;
  result.hasKimi = !!providers?.kimi;
  result.hasAnthropic = !!providers?.anthropic;
  result.hasCopilot = !!providers?.['github-copilot'];
  result.hasZaiPlan = !!providers?.['zai-coding-plan'];

  // Try to detect from lite config
  const { config: liteConfig } = parseConfig(getLiteConfig());
  if (liteConfig && typeof liteConfig === 'object') {
    const configObj = liteConfig as Record<string, unknown>;
    const presetName = configObj.preset as string;
    const presets = configObj.presets as Record<string, unknown>;
    const agents = presets?.[presetName] as
      | Record<string, { model?: string }>
      | undefined;

    if (agents) {
      const models = Object.values(agents)
        .map((a) => a?.model)
        .filter(Boolean);
      result.hasOpenAI ||= models.some((m) => m?.startsWith('openai/'));
      result.hasAnthropic ||= models.some((m) => m?.startsWith('anthropic/'));
      result.hasCopilot ||= models.some((m) =>
        m?.startsWith('github-copilot/'),
      );
      result.hasZaiPlan ||= models.some((m) =>
        m?.startsWith('zai-coding-plan/'),
      );
      result.hasOpencodeZen ||= models.some((m) => m?.startsWith('opencode/'));
    }

    if (configObj.tmux && typeof configObj.tmux === 'object') {
      const tmuxConfig = configObj.tmux as { enabled?: boolean };
      result.hasTmux = tmuxConfig.enabled === true;
    }
  }

  return result;
}
