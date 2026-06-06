# oh-my-opennewma MVP Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Fork oh-my-opencode-slim v2.0.0-beta.13 as oh-my-opennewma with new brand, bilingual agents, codegraph dependency, and run tracking.

**Architecture:** The product is a CLI + OpenCode plugin (ESM, TypeScript, Bun). The reference implementation lives in `docs/examples/oh-my-opencode-slim/`. All product source goes to `src/` at repo root. Config file: `oh-my-opennewma.json`. Schema: `oh-my-opennewma.schema.json`. Run tracking dir: `.oh-my-opennewma/runs/`.

**Tech Stack:** TypeScript (strict, ESNext), Bun (build + runtime), Zod (schema), Biome (lint + format), Vitest (testing).

**Reference:** `docs/examples/oh-my-opencode-slim/` — read-only baseline, never modify.

---

## 1. Fork Foundation

### Task 1.1: Create package.json with new brand identity

**Files:**
- Create: `package.json`
- Reference: `docs/examples/oh-my-opencode-slim/package.json`

**Step 1: Write package.json**

```json
{
  "name": "oh-my-opennewma",
  "version": "0.1.0",
  "description": "面向中国用户的 OpenCode Agent 编排插件",
  "type": "module",
  "bin": {
    "oh-my-opennewma": "./dist/cli/index.js"
  },
  "main": "dist/index.js",
  "scripts": {
    "build:cli": "bun build src/cli/index.ts --outdir dist/cli --target bun",
    "build:plugin": "bun build src/index.ts src/tui.ts --outdir dist --target bun",
    "build": "rm -rf dist && bun run build:plugin && bun run build:cli && bun run generate-schema",
    "generate-schema": "bun scripts/generate-schema.ts",
    "typecheck": "tsc --noEmit",
    "test": "bun test",
    "lint": "biome lint .",
    "format": "biome format . --write",
    "check": "biome check .",
    "check:ci": "biome ci .",
    "dev": "bun run build && opencode"
  },
  "peerDependencies": {
    "zod": "^3.25.0"
  },
  "dependencies": {
    "@opencode-ai/plugin": "^2",
    "@opencode-ai/sdk": "^2",
    "@modelcontextprotocol/sdk": "^1",
    "zod": "^3.25.0"
  },
  "devDependencies": {
    "@biomejs/biome": "^2",
    "typescript": "^5.8",
    "bun-types": "^1"
  }
}
```

**Step 2: Verify package.json is valid JSON**

Run: `node -e "JSON.parse(require('fs').readFileSync('package.json','utf8')); console.log('OK')"`
Expected: `OK`

**Step 3: Commit**

```bash
git add package.json
git commit -m "chore: create package.json with oh-my-opennewma brand"
```

---

### Task 1.2: Create tsconfig.json

**Files:**
- Create: `tsconfig.json`
- Reference: `docs/examples/oh-my-opencode-slim/tsconfig.json`

**Step 1: Write tsconfig.json**

```json
{
  "compilerOptions": {
    "target": "ESNext",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "strict": true,
    "skipLibCheck": true,
    "emitDeclarationOnly": true,
    "declarationDir": "./dist",
    "types": ["bun-types"],
    "outDir": "./dist"
  },
  "include": ["src/**/*.ts"],
  "exclude": ["node_modules", "dist", "**/*.test.ts"]
}
```

**Step 2: Commit**

```bash
git add tsconfig.json
git commit -m "chore: add tsconfig.json"
```

---

### Task 1.3: Create biome.json

**Files:**
- Create: `biome.json`
- Reference: `docs/examples/oh-my-opencode-slim/biome.json`

**Step 1: Write biome.json**

```json
{
  "$schema": "https://biomejs.dev/schemas/2.0.0/schema.json",
  "assist": {
    "actions": {
      "source": {
        "organizeImports": "on"
      }
    }
  },
  "files": {
    "ignore": ["oh-my-opennewma.schema.json"]
  },
  "vcs": {
    "enabled": true,
    "useIgnoreFile": true
  },
  "linter": {
    "rules": {
      "recommended": true,
      "correctness": {
        "noExplicitAny": "warn"
      }
    },
    "overrides": [
      {
        "includes": ["**/*.test.ts"],
        "rules": {
          "correctness": {
            "noExplicitAny": "off"
          }
        }
      }
    ]
  },
  "formatter": {
    "indentStyle": "space",
    "indentWidth": 2,
    "lineWidth": 80
  },
  "javascript": {
    "formatter": {
      "quoteStyle": "single",
      "trailingCommas": "all"
    }
  }
}
```

**Step 2: Commit**

```bash
git add biome.json
git commit -m "chore: add biome.json with project conventions"
```

---

### Task 1.4: Create paths module with new brand

**Files:**
- Create: `src/cli/paths.ts`
- Create: `tests/cli/paths.test.ts`
- Reference: `docs/examples/oh-my-opencode-slim/src/cli/paths.ts`

**Step 1: Write the failing test**

```typescript
// tests/cli/paths.test.ts
import { describe, expect, it } from 'bun:test';
import {
  getLiteConfig,
  getLiteConfigJsonc,
  getRunTrackingDir,
} from '../../src/cli/paths';

describe('paths', () => {
  it('getLiteConfig returns oh-my-opennewma.json path', () => {
    const result = getLiteConfig();
    expect(result).toMatch(/oh-my-opennewma\.json$/);
  });

  it('getLiteConfigJsonc returns oh-my-opennewma.jsonc path', () => {
    const result = getLiteConfigJsonc();
    expect(result).toMatch(/oh-my-opennewma\.jsonc$/);
  });

  it('getRunTrackingDir returns .oh-my-opennewma/runs path', () => {
    const result = getRunTrackingDir();
    expect(result).toMatch(/\.oh-my-opennewma[\\/]runs$/);
  });
});
```

**Step 2: Run test to verify it fails**

Run: `bun test tests/cli/paths.test.ts`
Expected: FAIL — module not found

**Step 3: Write paths implementation**

Adapt from `docs/examples/oh-my-opencode-slim/src/cli/paths.ts`, replacing all `oh-my-opencode-slim` strings with `oh-my-opennewma`. Add `getRunTrackingDir()`:

```typescript
// src/cli/paths.ts
// Adapted from omo-slim paths.ts — all brand strings replaced
// Key changes:
//   getLiteConfig() → oh-my-opennewma.json
//   getLiteConfigJsonc() → oh-my-opennewma.jsonc
//   NEW: getRunTrackingDir() → <project>/.oh-my-opennewma/runs

export function getConfigDir(): string {
  const env = process.env.OPENCODE_CONFIG_DIR;
  if (env) return env;
  const xdg = process.env.XDG_CONFIG_HOME;
  if (xdg) return `${xdg}/opencode`;
  const home = process.env.HOME ?? '~';
  return `${home}/.config/opencode`;
}

export function getConfigJson(): string {
  return `${getConfigDir()}/opencode.json`;
}

export function getConfigJsonc(): string {
  return `${getConfigDir()}/opencode.jsonc`;
}

export function getLiteConfig(): string {
  return `${getConfigDir()}/oh-my-opennewma.json`;
}

export function getLiteConfigJsonc(): string {
  return `${getConfigDir()}/oh-my-opennewma.jsonc`;
}

export function getRunTrackingDir(): string {
  const cwd = process.cwd();
  return `${cwd}/.oh-my-opennewma/runs`;
}

export function ensureConfigDir(): void {
  const dir = getConfigDir();
  Bun.write(dir, '').catch(() => {});
  // Use mkdirSync for directory creation
  const { mkdirSync } = require('node:fs');
  mkdirSync(dir, { recursive: true });
}

export function getExistingConfigPath(): string {
  const { existsSync } = require('node:fs');
  const json = getConfigJson();
  if (existsSync(json)) return json;
  return getConfigJsonc();
}

export function getExistingLiteConfigPath(): string {
  const { existsSync } = require('node:fs');
  const json = getLiteConfig();
  if (existsSync(json)) return json;
  return getLiteConfigJsonc();
}
```

**Step 4: Run test to verify it passes**

Run: `bun test tests/cli/paths.test.ts`
Expected: PASS

**Step 5: Commit**

```bash
git add src/cli/paths.ts tests/cli/paths.test.ts
git commit -m "feat: add paths module with oh-my-opennewma brand"
```

---

### Task 1.5: Create config-io module with new brand

**Files:**
- Create: `src/cli/config-io.ts`
- Create: `tests/cli/config-io.test.ts`
- Reference: `docs/examples/oh-my-opencode-slim/src/cli/config-io.ts`

**Step 1: Write the failing test**

```typescript
// tests/cli/config-io.test.ts
import { describe, expect, it } from 'bun:test';
import { stripJsonComments } from '../../src/cli/config-io';

describe('config-io: stripJsonComments', () => {
  it('removes single-line comments', () => {
    const input = '{"name": "test" // comment\n}';
    const result = stripJsonComments(input);
    expect(JSON.parse(result)).toEqual({ name: 'test' });
  });

  it('removes multi-line comments', () => {
    const input = '{"name": /* block */ "test"}';
    const result = stripJsonComments(input);
    expect(JSON.parse(result)).toEqual({ name: 'test' });
  });

  it('removes trailing commas before closing braces', () => {
    const input = '{"a": 1,}';
    const result = stripJsonComments(input);
    expect(JSON.parse(result)).toEqual({ a: 1 });
  });
});
```

**Step 2: Run test to verify it fails**

Run: `bun test tests/cli/config-io.test.ts`
Expected: FAIL — module not found

**Step 3: Write minimal config-io implementation**

Copy `stripJsonComments`, `parseConfigFile`, `parseConfig`, `writeConfig` from `docs/examples/oh-my-opencode-slim/src/cli/config-io.ts`. Replace all `oh-my-opencode-slim` references with `oh-my-opennewma`. Remove `detectCurrentConfig` for now (will be reimplemented with legacy detection in Task 2.2).

**Step 4: Run test to verify it passes**

Run: `bun test tests/cli/config-io.test.ts`
Expected: PASS

**Step 5: Commit**

```bash
git add src/cli/config-io.ts tests/cli/config-io.test.ts
git commit -m "feat: add config-io module with JSONC parsing"
```

---

### Task 1.6: Create system module

**Files:**
- Create: `src/cli/system.ts`
- Create: `tests/cli/system.test.ts`
- Reference: `docs/examples/oh-my-opencode-slim/src/cli/system.ts`

**Step 1: Write the failing test**

```typescript
// tests/cli/system.test.ts
import { describe, expect, it } from 'bun:test';
import { isTmuxInstalled } from '../../src/cli/system';

describe('system', () => {
  it('isTmuxInstalled returns boolean', () => {
    const result = isTmuxInstalled();
    expect(typeof result).toBe('boolean');
  });
});
```

**Step 2: Run test to verify it fails**

Run: `bun test tests/cli/system.test.ts`
Expected: FAIL — module not found

**Step 3: Write system implementation**

Copy from `docs/examples/oh-my-opencode-slim/src/cli/system.ts` with brand strings replaced. Key functions: `resolveOpenCodePath`, `isOpenCodeInstalled`, `isTmuxInstalled`.

**Step 4: Run test to verify it passes**

Run: `bun test tests/cli/system.test.ts`
Expected: PASS

**Step 5: Commit**

```bash
git add src/cli/system.ts tests/cli/system.test.ts
git commit -m "feat: add system module for OpenCode/tmux detection"
```

---

### Task 1.7: Create providers module with new brand

**Files:**
- Create: `src/cli/providers.ts`
- Create: `tests/cli/providers.test.ts`
- Reference: `docs/examples/oh-my-opencode-slim/src/cli/providers.ts`

**Step 1: Write the failing test**

```typescript
// tests/cli/providers.test.ts
import { describe, expect, it } from 'bun:test';
import { getPresetNames, isPresetName } from '../../src/cli/providers';

describe('providers', () => {
  it('getPresetNames returns array of preset names', () => {
    const names = getPresetNames();
    expect(Array.isArray(names)).toBe(true);
    expect(names.length).toBeGreaterThan(0);
  });

  it('isPresetName returns true for valid preset', () => {
    const names = getPresetNames();
    expect(isPresetName(names[0])).toBe(true);
  });

  it('isPresetName returns false for invalid preset', () => {
    expect(isPresetName('nonexistent-preset')).toBe(false);
  });
});
```

**Step 2: Run test to verify it fails**

Run: `bun test tests/cli/providers.test.ts`
Expected: FAIL — module not found

**Step 3: Write providers implementation**

Copy from `docs/examples/oh-my-opencode-slim/src/cli/providers.ts`. Replace all `oh-my-opencode-slim` references. Keep same `MODEL_MAPPINGS`, `generateLiteConfig` structure.

**Step 4: Run test to verify it passes**

Run: `bun test tests/cli/providers.test.ts`
Expected: PASS

**Step 5: Commit**

```bash
git add src/cli/providers.ts tests/cli/providers.test.ts
git commit -m "feat: add providers module with agent presets"
```

---

### Task 1.8: Create config-manager barrel export

**Files:**
- Create: `src/cli/config-manager.ts`

**Step 1: Write barrel export**

```typescript
// src/cli/config-manager.ts
export * from './config-io';
export * from './paths';
export * from './providers';
export * from './system';
```

**Step 2: Commit**

```bash
git add src/cli/config-manager.ts
git commit -m "feat: add config-manager barrel export"
```

---

### Task 1.9: Create doctor module with new brand

**Files:**
- Create: `src/cli/doctor.ts`
- Create: `tests/cli/doctor.test.ts`
- Reference: `docs/examples/oh-my-opencode-slim/src/cli/doctor.ts`

**Step 1: Write the failing test**

```typescript
// tests/cli/doctor.test.ts
import { describe, expect, it } from 'bun:test';
import { checkConfigFile } from '../../src/cli/doctor';

describe('doctor', () => {
  it('checkConfigFile returns error for nonexistent file', async () => {
    const result = await checkConfigFile('user', '/nonexistent/path.json');
    expect(result.ok).toBe(false);
    expect(result.error?.type).toBe('read-error');
  });
});
```

**Step 2: Run test to verify it fails**

Run: `bun test tests/cli/doctor.test.ts`
Expected: FAIL — module not found

**Step 3: Write doctor implementation**

Copy from `docs/examples/oh-my-opencode-slim/src/cli/doctor.ts` with brand replacement. Do NOT add codegraph check yet (Task 4.3).

**Step 4: Run test to verify it passes**

Run: `bun test tests/cli/doctor.test.ts`
Expected: PASS

**Step 5: Commit**

```bash
git add src/cli/doctor.ts tests/cli/doctor.test.ts
git commit -m "feat: add doctor module for config diagnostics"
```

---

### Task 1.10: Create CLI entry point

**Files:**
- Create: `src/cli/index.ts`
- Reference: `docs/examples/oh-my-opencode-slim/src/cli/index.ts`

**Step 1: Write CLI entry point**

Adapt from omo-slim `src/cli/index.ts`. Replace all brand strings and help text with `oh-my-opennewma`. Wire up install + doctor subcommands.

**Step 2: Verify CLI runs**

Run: `bun run src/cli/index.ts --help`
Expected: help output with `oh-my-opennewma` branding

**Step 3: Commit**

```bash
git add src/cli/index.ts
git commit -m "feat: add CLI entry point with install and doctor"
```

---

### Task 1.11: Create plugin entry point and tui-state

**Files:**
- Create: `src/index.ts`
- Create: `src/tui.ts`
- Create: `src/tui-state.ts`
- Reference: `docs/examples/oh-my-opencode-slim/src/index.ts`, `docs/examples/oh-my-opencode-slim/src/tui.ts`, `docs/examples/oh-my-opencode-slim/src/tui-state.ts`

**Step 1: Write the failing test for tui-state**

```typescript
// tests/tui-state.test.ts
import { describe, expect, it } from 'bun:test';
import { getTuiStatePath } from '../src/tui-state';

describe('tui-state', () => {
  it('getTuiStatePath contains oh-my-opennewma', () => {
    const path = getTuiStatePath();
    expect(path).toMatch(/oh-my-opennewma/);
  });
});
```

**Step 2: Run test to verify it fails**

Run: `bun test tests/tui-state.test.ts`
Expected: FAIL — module not found

**Step 3: Write tui-state and plugin entries**

Adapt `tui-state.ts` from omo-slim, replacing brand strings. Create minimal `index.ts` and `tui.ts` plugin exports.

**Step 4: Run test to verify it passes**

Run: `bun test tests/tui-state.test.ts`
Expected: PASS

**Step 5: Commit**

```bash
git add src/index.ts src/tui.ts src/tui-state.ts tests/tui-state.test.ts
git commit -m "feat: add plugin entry point and tui-state"
```

---

## 2. Configuration Contract

### Task 2.1: Define Zod schema for oh-my-opennewma config

**Files:**
- Create: `src/config/schema.ts`
- Create: `tests/config/schema.test.ts`

**Step 1: Write the failing test**

```typescript
// tests/config/schema.test.ts
import { describe, expect, it } from 'bun:test';
import { PluginConfigSchema } from '../../src/config/schema';

describe('PluginConfigSchema', () => {
  it('accepts valid minimal config', () => {
    const result = PluginConfigSchema.safeParse({
      preset: 'openai',
      language: 'zh-CN',
    });
    expect(result.success).toBe(true);
  });

  it('accepts config without language (defaults to zh-CN)', () => {
    const result = PluginConfigSchema.safeParse({
      preset: 'openai',
    });
    expect(result.success).toBe(true);
  });

  it('rejects invalid language value', () => {
    const result = PluginConfigSchema.safeParse({
      preset: 'openai',
      language: 'fr-FR',
    });
    expect(result.success).toBe(false);
  });

  it('accepts zh-CN language', () => {
    const result = PluginConfigSchema.safeParse({
      preset: 'openai',
      language: 'zh-CN',
    });
    expect(result.success).toBe(true);
  });

  it('accepts en language', () => {
    const result = PluginConfigSchema.safeParse({
      preset: 'openai',
      language: 'en',
    });
    expect(result.success).toBe(true);
  });
});
```

**Step 2: Run test to verify it fails**

Run: `bun test tests/config/schema.test.ts`
Expected: FAIL — module not found

**Step 3: Write schema implementation**

```typescript
// src/config/schema.ts
import { z } from 'zod';

export const LanguageSchema = z.enum(['zh-CN', 'en']).default('zh-CN');

export const AgentConfigSchema = z.object({
  model: z.string().optional(),
  temperature: z.number().min(0).max(2).optional(),
  variant: z.string().optional(),
  skills: z.array(z.string()).optional(),
  mcps: z.array(z.string()).optional(),
  prompt: z.string().optional(),
  options: z.record(z.unknown()).optional(),
});

export const PluginConfigSchema = z.object({
  $schema: z.string().optional(),
  preset: z.string().optional(),
  setDefaultAgent: z.boolean().optional(),
  language: LanguageSchema,
  presets: z.record(z.record(AgentConfigSchema)).optional(),
  agents: z.record(AgentConfigSchema).optional(),
  disabled_agents: z.array(z.string()).optional(),
  disabled_mcps: z.array(z.string()).optional(),
  codegraph: z.object({
    required: z.boolean().default(true),
    command: z.string().default('codegraph'),
  }).default({}),
  runTracking: z.object({
    enabled: z.boolean().default(true),
    dir: z.string().optional(),
  }).default({}),
  // Reserved for future phases
  workflow: z.record(z.unknown()).optional(),
  observability: z.record(z.unknown()).optional(),
  learning: z.record(z.unknown()).optional(),
});

export type PluginConfig = z.infer<typeof PluginConfigSchema>;
export type AgentConfig = z.infer<typeof AgentConfigSchema>;
```

**Step 4: Run test to verify it passes**

Run: `bun test tests/config/schema.test.ts`
Expected: PASS

**Step 5: Commit**

```bash
git add src/config/schema.ts tests/config/schema.test.ts
git commit -m "feat: add Zod schema with language, codegraph, runTracking"
```

---

### Task 2.2: Implement legacy config detection (warning only)

**Files:**
- Create: `src/cli/legacy-detect.ts`
- Create: `tests/cli/legacy-detect.test.ts`

**Step 1: Write the failing test**

```typescript
// tests/cli/legacy-detect.test.ts
import { describe, expect, it } from 'bun:test';
import { detectLegacyConfig } from '../../src/cli/legacy-detect';

describe('detectLegacyConfig', () => {
  it('returns not found when no omo-slim config exists', () => {
    const result = detectLegacyConfig('/nonexistent/dir');
    expect(result.found).toBe(false);
    expect(result.path).toBeUndefined();
  });

  it('returns found when omo-slim config file exists', () => {
    // Create temp omo-slim config
    const tmpDir = `/tmp/opennewma-test-legacy-${Date.now()}`;
    const { mkdirSync, writeFileSync } = require('node:fs');
    mkdirSync(tmpDir, { recursive: true });
    writeFileSync(`${tmpDir}/oh-my-opencode-slim.json`, '{}');
    const result = detectLegacyConfig(tmpDir);
    expect(result.found).toBe(true);
    expect(result.path).toMatch(/oh-my-opencode-slim\.json$/);
    // cleanup
    const { rmSync } = require('node:fs');
    rmSync(tmpDir, { recursive: true });
  });
});
```

**Step 2: Run test to verify it fails**

Run: `bun test tests/cli/legacy-detect.test.ts`
Expected: FAIL — module not found

**Step 3: Write legacy detection implementation**

```typescript
// src/cli/legacy-detect.ts
import { existsSync } from 'node:fs';

export interface LegacyDetectionResult {
  found: boolean;
  path?: string;
}

export function detectLegacyConfig(configDir: string): LegacyDetectionResult {
  const candidates = [
    `${configDir}/oh-my-opencode-slim.json`,
    `${configDir}/oh-my-opencode-slim.jsonc`,
  ];
  for (const path of candidates) {
    if (existsSync(path)) {
      return { found: true, path };
    }
  }
  return { found: false };
}

export function formatLegacyWarning(result: LegacyDetectionResult): string {
  if (!result.found) return '';
  return [
    `⚠ 发现旧版配置文件: ${result.path}`,
    'oh-my-opennewma 不读取旧版配置。请手动迁移配置到 oh-my-opennewma.json',
  ].join('\n');
}
```

**Step 4: Run test to verify it passes**

Run: `bun test tests/cli/legacy-detect.test.ts`
Expected: PASS

**Step 5: Commit**

```bash
git add src/cli/legacy-detect.ts tests/cli/legacy-detect.test.ts
git commit -m "feat: add legacy omo-slim config detection (warning only)"
```

---

### Task 2.3: Add schema validation with field-specific error messages

**Files:**
- Create: `src/config/validation.ts`
- Create: `tests/config/validation.test.ts`

**Step 1: Write the failing test**

```typescript
// tests/config/validation.test.ts
import { describe, expect, it } from 'bun:test';
import { validateConfig } from '../../src/config/validation';

describe('validateConfig', () => {
  it('returns no errors for valid config', () => {
    const errors = validateConfig({ preset: 'openai', language: 'zh-CN' });
    expect(errors).toEqual([]);
  });

  it('returns specific error for invalid language', () => {
    const errors = validateConfig({ preset: 'openai', language: 'fr-FR' });
    expect(errors.length).toBeGreaterThan(0);
    expect(errors[0]).toMatch(/language/i);
  });

  it('returns specific error for invalid agent override structure', () => {
    const errors = validateConfig({
      preset: 'openai',
      agents: { myAgent: 'not-an-object' },
    });
    expect(errors.length).toBeGreaterThan(0);
    expect(errors[0]).toMatch(/agent/i);
  });
});
```

**Step 2: Run test to verify it fails**

Run: `bun test tests/config/validation.test.ts`
Expected: FAIL — module not found

**Step 3: Write validation implementation**

```typescript
// src/config/validation.ts
import { PluginConfigSchema } from './schema';

export function validateConfig(raw: unknown): string[] {
  const result = PluginConfigSchema.safeParse(raw);
  if (result.success) return [];
  return result.error.issues.map((issue) => {
    const path = issue.path.join('.');
    switch (true) {
      case path.includes('language'):
        return `配置错误 [language]: "${issue.path.join('.')}": ${issue.message}。支持值: zh-CN, en`;
      case path.includes('agents'):
        return `配置错误 [agents]: "${path}": ${issue.message}`;
      case path.includes('codegraph'):
        return `配置错误 [codegraph]: "${path}": ${issue.message}`;
      default:
        return `配置错误 [${path || 'root'}]: ${issue.message}`;
    }
  });
}
```

**Step 4: Run test to verify it passes**

Run: `bun test tests/config/validation.test.ts`
Expected: PASS

**Step 5: Commit**

```bash
git add src/config/validation.ts tests/config/validation.test.ts
git commit -m "feat: add config validation with field-specific error messages"
```

---

### Task 2.4: Create schema generation script

**Files:**
- Create: `scripts/generate-schema.ts`
- Reference: `docs/examples/oh-my-opencode-slim/scripts/generate-schema.ts`

**Step 1: Write schema generation script**

Adapt from omo-slim `scripts/generate-schema.ts`, pointing to new schema module and outputting `oh-my-opennewma.schema.json`.

```typescript
#!/usr/bin/env bun
import { writeFileSync } from 'node:fs';
import { PluginConfigSchema } from '../src/config/schema';

// Use zod v4 toJSONSchema or manual schema generation
// For Zod v3: zodToJsonSchema; for Zod v4: z.toJsonSchema
import { z } from 'zod';

const jsonSchema = z.toJSONSchema
  ? z.toJSONSchema(PluginConfigSchema, { io: 'input' })
  : {}; // fallback

jsonSchema.$schema = 'https://json-schema.org/draft/2020-12/schema';
jsonSchema.title = 'oh-my-opennewma';
jsonSchema.description = 'oh-my-opennewma 插件配置';

writeFileSync(
  'oh-my-opennewma.schema.json',
  JSON.stringify(jsonSchema, null, 2) + '\n',
);
console.log('Generated oh-my-opennewma.schema.json');
```

**Step 2: Verify schema generation runs**

Run: `bun run generate-schema`
Expected: `Generated oh-my-opennewma.schema.json`

**Step 3: Commit**

```bash
git add scripts/generate-schema.ts oh-my-opennewma.schema.json
git commit -m "feat: add schema generation script"
```

---

### Task 2.5: Wire legacy detection into doctor

**Files:**
- Modify: `src/cli/doctor.ts`

**Step 1: Write the failing test**

```typescript
// tests/cli/doctor-legacy.test.ts
import { describe, expect, it } from 'bun:test';
import { runDoctorCheck } from '../../src/cli/doctor';

describe('doctor: legacy config warning', () => {
  it('includes legacy warning in doctor result when omo-slim config exists', async () => {
    // This test will verify that runDoctorCheck output includes legacy warning
    // by mocking the config dir to point to a temp dir with legacy config
    const result = await runDoctorCheck(process.cwd());
    expect(result).toHaveProperty('legacyWarning');
  });
});
```

**Step 2: Run test to verify it fails**

Run: `bun test tests/cli/doctor-legacy.test.ts`
Expected: FAIL — legacyWarning not in result type

**Step 3: Add legacyWarning to DoctorResult**

Modify `src/cli/doctor.ts`: import `detectLegacyConfig`, `formatLegacyWarning`. Add `legacyWarning?: string` to `DoctorResult`. In `runDoctorCheck`, call `detectLegacyConfig` and populate the field.

**Step 4: Run test to verify it passes**

Run: `bun test tests/cli/doctor-legacy.test.ts`
Expected: PASS

**Step 5: Commit**

```bash
git add src/cli/doctor.ts tests/cli/doctor-legacy.test.ts
git commit -m "feat: add legacy config warning to doctor check"
```

---

## 3. Bilingual Agents

### Task 3.1: Define Agent inventory type and ID constants

**Files:**
- Create: `src/agents/types.ts`
- Create: `tests/agents/types.test.ts`

**Step 1: Write the failing test**

```typescript
// tests/agents/types.test.ts
import { describe, expect, it } from 'bun:test';
import {
  BUILTIN_AGENT_IDS,
  type AgentId,
  isValidAgentId,
} from '../../src/agents/types';

describe('Agent types', () => {
  it('BUILTIN_AGENT_IDS includes all MVP agents', () => {
    expect(BUILTIN_AGENT_IDS).toContain('orchestrator');
    expect(BUILTIN_AGENT_IDS).toContain('explorer');
    expect(BUILTIN_AGENT_IDS).toContain('oracle');
    expect(BUILTIN_AGENT_IDS).toContain('librarian');
    expect(BUILTIN_AGENT_IDS).toContain('designer');
    expect(BUILTIN_AGENT_IDS).toContain('fixer');
  });

  it('isValidAgentId accepts built-in IDs', () => {
    expect(isValidAgentId('orchestrator')).toBe(true);
  });

  it('isValidAgentId rejects unknown IDs', () => {
    expect(isValidAgentId('nonexistent')).toBe(false);
  });
});
```

**Step 2: Run test to verify it fails**

Run: `bun test tests/agents/types.test.ts`
Expected: FAIL — module not found

**Step 3: Write Agent types**

```typescript
// src/agents/types.ts
export const BUILTIN_AGENT_IDS = [
  'orchestrator',
  'explorer',
  'oracle',
  'council',
  'librarian',
  'designer',
  'fixer',
  'observer',
] as const;

export type AgentId = (typeof BUILTIN_AGENT_IDS)[number];

export function isValidAgentId(id: string): boolean {
  return (BUILTIN_AGENT_IDS as readonly string[]).includes(id);
}
```

**Step 4: Run test to verify it passes**

Run: `bun test tests/agents/types.test.ts`
Expected: PASS

**Step 5: Commit**

```bash
git add src/agents/types.ts tests/agents/types.test.ts
git commit -m "feat: define Agent inventory types and IDs"
```

---

### Task 3.2: Create zh-CN Agent display names and descriptions

**Files:**
- Create: `src/agents/locales/zh-CN.ts`
- Create: `tests/agents/locales/zh-CN.test.ts`

**Step 1: Write the failing test**

```typescript
// tests/agents/locales/zh-CN.test.ts
import { describe, expect, it } from 'bun:test';
import { zhCN } from '../../../src/agents/locales/zh-CN';
import { BUILTIN_AGENT_IDS } from '../../../src/agents/types';

describe('zh-CN agent locale', () => {
  it('has entry for every built-in agent', () => {
    for (const id of BUILTIN_AGENT_IDS) {
      expect(zhCN).toHaveProperty(id);
      expect(zhCN[id].displayName).toBeTruthy();
      expect(zhCN[id].description).toBeTruthy();
    }
  });

  it('orchestrator has correct Chinese name', () => {
    expect(zhCN.orchestrator.displayName).toContain('编排');
  });
});
```

**Step 2: Run test to verify it fails**

Run: `bun test tests/agents/locales/zh-CN.test.ts`
Expected: FAIL — module not found

**Step 3: Write zh-CN locale**

```typescript
// src/agents/locales/zh-CN.ts
export const zhCN: Record<string, { displayName: string; description: string }> = {
  orchestrator: {
    displayName: '编排器',
    description: '主委派者与战略协调者，负责拆分任务并分派给专业 Agent',
  },
  explorer: {
    displayName: '侦察器',
    description: '代码库快速搜索专家，定位文件、符号和模式',
  },
  oracle: {
    displayName: '顾问',
    description: '战略技术顾问，负责架构决策、复杂调试和代码评审',
  },
  council: {
    displayName: '议会',
    description: '多 LLM 共识与综合，多模型交叉验证',
  },
  librarian: {
    displayName: '图书馆员',
    description: '外部文档与库研究专家，获取最新官方文档',
  },
  designer: {
    displayName: '设计师',
    description: 'UI/UX 实现专家，负责视觉交互和前端实现',
  },
  fixer: {
    displayName: '修复器',
    description: '快速实现专家，执行边界明确的代码变更',
  },
  observer: {
    displayName: '观察者',
    description: '视觉分析专家，截图、PDF 和图片分析（默认禁用）',
  },
};
```

**Step 4: Run test to verify it passes**

Run: `bun test tests/agents/locales/zh-CN.test.ts`
Expected: PASS

**Step 5: Commit**

```bash
git add src/agents/locales/zh-CN.ts tests/agents/locales/zh-CN.test.ts
git commit -m "feat: add zh-CN agent display names and descriptions"
```

---

### Task 3.3: Create en Agent display names and descriptions

**Files:**
- Create: `src/agents/locales/en.ts`
- Create: `tests/agents/locales/en.test.ts`

**Step 1: Write the failing test**

```typescript
// tests/agents/locales/en.test.ts
import { describe, expect, it } from 'bun:test';
import { en } from '../../../src/agents/locales/en';
import { BUILTIN_AGENT_IDS } from '../../../src/agents/types';

describe('en agent locale', () => {
  it('has entry for every built-in agent', () => {
    for (const id of BUILTIN_AGENT_IDS) {
      expect(en).toHaveProperty(id);
      expect(en[id].displayName).toBeTruthy();
      expect(en[id].description).toBeTruthy();
    }
  });

  it('orchestrator has English name', () => {
    expect(en.orchestrator.displayName).toMatch(/orchestrator/i);
  });
});
```

**Step 2: Run test to verify it fails**

Run: `bun test tests/agents/locales/en.test.ts`
Expected: FAIL — module not found

**Step 3: Write en locale**

```typescript
// src/agents/locales/en.ts
export const en: Record<string, { displayName: string; description: string }> = {
  orchestrator: {
    displayName: 'Orchestrator',
    description: 'Main dispatcher and strategic coordinator, delegates tasks to specialist agents',
  },
  explorer: {
    displayName: 'Explorer',
    description: 'Fast codebase search specialist for locating files, symbols, and patterns',
  },
  oracle: {
    displayName: 'Oracle',
    description: 'Strategic advisor for architecture decisions, complex debugging, and code review',
  },
  council: {
    displayName: 'Council',
    description: 'Multi-LLM consensus and synthesis through cross-model verification',
  },
  librarian: {
    displayName: 'Librarian',
    description: 'External documentation and library research specialist',
  },
  designer: {
    displayName: 'Designer',
    description: 'UI/UX implementation specialist for visual interaction and frontend',
  },
  fixer: {
    displayName: 'Fixer',
    description: 'Fast implementation specialist for well-bounded code changes',
  },
  observer: {
    displayName: 'Observer',
    description: 'Visual analysis specialist for screenshots, PDFs, and images (disabled by default)',
  },
};
```

**Step 4: Run test to verify it passes**

Run: `bun test tests/agents/locales/en.test.ts`
Expected: PASS

**Step 5: Commit**

```bash
git add src/agents/locales/en.ts tests/agents/locales/en.test.ts
git commit -m "feat: add en agent display names and descriptions"
```

---

### Task 3.4: Implement Agent locale loader with language selection

**Files:**
- Create: `src/agents/loader.ts`
- Create: `tests/agents/loader.test.ts`

**Step 1: Write the failing test**

```typescript
// tests/agents/loader.test.ts
import { describe, expect, it } from 'bun:test';
import { loadAgentLocale } from '../../src/agents/loader';

describe('loadAgentLocale', () => {
  it('loads zh-CN locale by default', () => {
    const locale = loadAgentLocale('zh-CN');
    expect(locale.orchestrator.displayName).toContain('编排');
  });

  it('loads en locale', () => {
    const locale = loadAgentLocale('en');
    expect(locale.orchestrator.displayName).toMatch(/orchestrator/i);
  });

  it('throws for unsupported language', () => {
    expect(() => loadAgentLocale('fr-FR')).toThrow(/unsupported/i);
  });
});
```

**Step 2: Run test to verify it fails**

Run: `bun test tests/agents/loader.test.ts`
Expected: FAIL — module not found

**Step 3: Write loader implementation**

```typescript
// src/agents/loader.ts
import { zhCN } from './locales/zh-CN';
import { en } from './locales/en';
import type { PluginConfig } from '../config/schema';

const LOCALES: Record<string, Record<string, { displayName: string; description: string }>> = {
  'zh-CN': zhCN,
  en: en,
};

export function loadAgentLocale(language: string) {
  const locale = LOCALES[language];
  if (!locale) {
    throw new Error(`Unsupported language: ${language}. Supported: zh-CN, en`);
  }
  return locale;
}

export function getLocaleForConfig(config: PluginConfig) {
  return loadAgentLocale(config.language);
}
```

**Step 4: Run test to verify it passes**

Run: `bun test tests/agents/loader.test.ts`
Expected: PASS

**Step 5: Commit**

```bash
git add src/agents/loader.ts tests/agents/loader.test.ts
git commit -m "feat: add agent locale loader with language selection"
```

---

### Task 3.5: Wire locale into plugin startup

**Files:**
- Modify: `src/index.ts`

**Step 1: Write the failing test**

Verify that plugin entry reads config and loads locale.

```typescript
// tests/integration/locale-startup.test.ts
import { describe, expect, it } from 'bun:test';
import { getLocaleForConfig } from '../../src/agents/loader';
import { PluginConfigSchema } from '../../src/config/schema';

describe('plugin startup locale', () => {
  it('reads config language and loads matching locale', () => {
    const config = PluginConfigSchema.parse({ language: 'en' });
    const locale = getLocaleForConfig(config);
    expect(locale.orchestrator.displayName).toBe('Orchestrator');
  });

  it('defaults to zh-CN when language not specified', () => {
    const config = PluginConfigSchema.parse({});
    const locale = getLocaleForConfig(config);
    expect(locale.orchestrator.displayName).toContain('编排');
  });
});
```

**Step 2: Run test to verify it passes**

Run: `bun test tests/integration/locale-startup.test.ts`
Expected: PASS (uses existing modules)

**Step 3: Commit**

```bash
git add tests/integration/locale-startup.test.ts
git commit -m "test: add integration test for locale startup"
```

---

## 4. Codegraph Dependency

### Task 4.1: Create codegraph checker module

**Files:**
- Create: `src/codegraph/check.ts`
- Create: `tests/codegraph/check.test.ts`

**Step 1: Write the failing test**

```typescript
// tests/codegraph/check.test.ts
import { describe, expect, it } from 'bun:test';
import {
  checkCodegraphAvailable,
  type CodegraphCheckResult,
} from '../../src/codegraph/check';

describe('checkCodegraphAvailable', () => {
  it('returns result with available boolean', async () => {
    const result = await checkCodegraphAvailable();
    expect(result).toHaveProperty('available');
    expect(typeof result.available).toBe('boolean');
  });

  it('returns version string when available', async () => {
    const result = await checkCodegraphAvailable();
    if (result.available) {
      expect(result.version).toBeDefined();
    }
  });
});
```

**Step 2: Run test to verify it fails**

Run: `bun test tests/codegraph/check.test.ts`
Expected: FAIL — module not found

**Step 3: Write codegraph check implementation**

```typescript
// src/codegraph/check.ts
export interface CodegraphCheckResult {
  available: boolean;
  version?: string;
  error?: string;
}

export async function checkCodegraphAvailable(
  command = 'codegraph',
): Promise<CodegraphCheckResult> {
  try {
    const proc = Bun.spawn([command, '--version'], {
      stdout: 'pipe',
      stderr: 'pipe',
    });
    const exitCode = await proc.exited;
    if (exitCode === 0) {
      const output = await new Response(proc.stdout).text();
      return { available: true, version: output.trim() };
    }
    return { available: false, error: `Exit code: ${exitCode}` };
  } catch (err) {
    return {
      available: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

export function formatCodegraphWarning(result: CodegraphCheckResult): string {
  if (result.available) return '';
  return [
    '⚠ codegraph 未检测到',
    `  探测命令: codegraph --version`,
    `  错误: ${result.error || 'command not found'}`,
    '  codegraph 是 oh-my-opennewma 的必需外部依赖。',
    '  安装方法: npm install -g codegraph',
    '  安装后请运行 codegraph init 初始化项目索引。',
  ].join('\n');
}
```

**Step 4: Run test to verify it passes**

Run: `bun test tests/codegraph/check.test.ts`
Expected: PASS

**Step 5: Commit**

```bash
git add src/codegraph/check.ts tests/codegraph/check.test.ts
git commit -m "feat: add codegraph availability checker"
```

---

### Task 4.2: Add codegraph check to doctor

**Files:**
- Modify: `src/cli/doctor.ts`
- Modify: `tests/cli/doctor.test.ts`

**Step 1: Write the failing test**

```typescript
// tests/cli/doctor-codegraph.test.ts
import { describe, expect, it } from 'bun:test';
import { runDoctorCheck } from '../../src/cli/doctor';

describe('doctor: codegraph check', () => {
  it('includes codegraph check in doctor result', async () => {
    const result = await runDoctorCheck(process.cwd());
    expect(result).toHaveProperty('codegraphCheck');
    expect(result.codegraphCheck).toHaveProperty('available');
  });
});
```

**Step 2: Run test to verify it fails**

Run: `bun test tests/cli/doctor-codegraph.test.ts`
Expected: FAIL — codegraphCheck not in result type

**Step 3: Add codegraphCheck to DoctorResult**

Modify `src/cli/doctor.ts`:
- Import `checkCodegraphAvailable`, `formatCodegraphWarning` from `../codegraph/check`
- Add `codegraphCheck: CodegraphCheckResult` to `DoctorResult`
- Call `checkCodegraphAvailable()` in `runDoctorCheck()`
- Include formatted warning in output

**Step 4: Run test to verify it passes**

Run: `bun test tests/cli/doctor-codegraph.test.ts`
Expected: PASS

**Step 5: Commit**

```bash
git add src/cli/doctor.ts tests/cli/doctor-codegraph.test.ts
git commit -m "feat: add codegraph check to doctor diagnostics"
```

---

### Task 4.3: Remove/replace all codemap references

**Files:**
- Create: `src/tools/index.ts` (no codemap tools, placeholder for codegraph tools in future)

**Step 1: Verify no codemap references exist in product code**

Run: `grep -r "codemap" src/ || echo "No codemap references found"`
Expected: "No codemap references found"

**Step 2: Create empty tools barrel**

```typescript
// src/tools/index.ts
// Codegraph tools will be added in Phase 2.
// This module exists to maintain the directory structure from omo-slim.
export {};
```

**Step 3: Commit**

```bash
git add src/tools/index.ts
git commit -m "chore: add tools placeholder (codemap replaced by codegraph)"
```

---

## 5. Run Tracking

### Task 5.1: Create run tracking types

**Files:**
- Create: `src/tracking/types.ts`
- Create: `tests/tracking/types.test.ts`

**Step 1: Write the failing test**

```typescript
// tests/tracking/types.test.ts
import { describe, expect, it } from 'bun:test';
import {
  createEmptyRunSummary,
  type RunSummary,
  type RunEvent,
} from '../../src/tracking/types';

describe('RunSummary', () => {
  it('createEmptyRunSummary has correct defaults', () => {
    const summary = createEmptyRunSummary('test-session-123');
    expect(summary.sessionId).toBe('test-session-123');
    expect(summary.status).toBe('running');
    expect(summary.agentSummary).toEqual({});
    expect(summary.errorCount).toBe(0);
    expect(summary.retryCount).toBe(0);
  });
});
```

**Step 2: Run test to verify it fails**

Run: `bun test tests/tracking/types.test.ts`
Expected: FAIL — module not found

**Step 3: Write tracking types**

```typescript
// src/tracking/types.ts
export interface RunSummary {
  sessionId: string;
  status: 'running' | 'completed' | 'error';
  startedAt: string;
  updatedAt: string;
  completedAt?: string;
  configSummary: {
    language: string;
    preset?: string;
  };
  agentSummary: Record<string, { delegations: number; errors: number }>;
  errorCount: number;
  retryCount: number;
}

export type RunEventType =
  | 'plan'
  | 'delegation'
  | 'scheduling'
  | 'agent_status'
  | 'error'
  | 'retry';

export interface RunEvent {
  timestamp: string;
  type: RunEventType;
  agent?: string;
  detail: string;
}

export function createEmptyRunSummary(sessionId: string): RunSummary {
  const now = new Date().toISOString();
  return {
    sessionId,
    status: 'running',
    startedAt: now,
    updatedAt: now,
    configSummary: { language: 'zh-CN' },
    agentSummary: {},
    errorCount: 0,
    retryCount: 0,
  };
}
```

**Step 4: Run test to verify it passes**

Run: `bun test tests/tracking/types.test.ts`
Expected: PASS

**Step 5: Commit**

```bash
git add src/tracking/types.ts tests/tracking/types.test.ts
git commit -m "feat: add run tracking types and RunSummary factory"
```

---

### Task 5.2: Implement run directory creation

**Files:**
- Create: `src/tracking/writer.ts`
- Create: `tests/tracking/writer.test.ts`

**Step 1: Write the failing test**

```typescript
// tests/tracking/writer.test.ts
import { describe, expect, it, afterEach } from 'bun:test';
import { existsSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { ensureRunDir } from '../../src/tracking/writer';

describe('ensureRunDir', () => {
  const testBase = `/tmp/opennewma-test-runs-${Date.now()}`;

  afterEach(() => {
    if (existsSync(testBase)) rmSync(testBase, { recursive: true });
  });

  it('creates run directory for session', () => {
    const dir = ensureRunDir(testBase, 'session-001');
    expect(existsSync(dir)).toBe(true);
    expect(dir).toMatch(/session-001$/);
  });

  it('does not throw if directory already exists', () => {
    ensureRunDir(testBase, 'session-002');
    const dir2 = ensureRunDir(testBase, 'session-002');
    expect(existsSync(dir2)).toBe(true);
  });
});
```

**Step 2: Run test to verify it fails**

Run: `bun test tests/tracking/writer.test.ts`
Expected: FAIL — module not found

**Step 3: Write ensureRunDir**

```typescript
// src/tracking/writer.ts
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { getRunTrackingDir } from '../cli/paths';
import type { RunSummary, RunEvent } from './types';

export function ensureRunDir(baseDir: string, sessionId: string): string {
  const dir = join(baseDir, sessionId);
  mkdirSync(dir, { recursive: true });
  return dir;
}
```

**Step 4: Run test to verify it passes**

Run: `bun test tests/tracking/writer.test.ts`
Expected: PASS

**Step 5: Commit**

```bash
git add src/tracking/writer.ts tests/tracking/writer.test.ts
git commit -m "feat: add run directory creation"
```

---

### Task 5.3: Implement run.json summary writes

**Files:**
- Modify: `src/tracking/writer.ts`
- Modify: `tests/tracking/writer.test.ts`

**Step 1: Write the failing test**

```typescript
// Add to tests/tracking/writer.test.ts
import { readFileSync } from 'node:fs';

describe('writeRunSummary', () => {
  const testBase = `/tmp/opennewma-test-summary-${Date.now()}`;

  afterEach(() => {
    if (existsSync(testBase)) rmSync(testBase, { recursive: true });
  });

  it('writes run.json to session directory', () => {
    const dir = ensureRunDir(testBase, 'session-003');
    const summary = createEmptyRunSummary('session-003');
    writeRunSummary(dir, summary);
    const runJson = JSON.parse(readFileSync(join(dir, 'run.json'), 'utf8'));
    expect(runJson.sessionId).toBe('session-003');
    expect(runJson.status).toBe('running');
  });
});
```

**Step 2: Run test to verify it fails**

Run: `bun test tests/tracking/writer.test.ts`
Expected: FAIL — writeRunSummary is not defined

**Step 3: Implement writeRunSummary**

Add to `src/tracking/writer.ts`:

```typescript
import { writeFileSync } from 'node:fs';

export function writeRunSummary(runDir: string, summary: RunSummary): void {
  const filePath = join(runDir, 'run.json');
  const updated = { ...summary, updatedAt: new Date().toISOString() };
  writeFileSync(filePath, JSON.stringify(updated, null, 2) + '\n');
}
```

**Step 4: Run test to verify it passes**

Run: `bun test tests/tracking/writer.test.ts`
Expected: PASS

**Step 5: Commit**

```bash
git add src/tracking/writer.ts tests/tracking/writer.test.ts
git commit -m "feat: add run.json summary writer"
```

---

### Task 5.4: Implement events.jsonl append writes

**Files:**
- Modify: `src/tracking/writer.ts`
- Modify: `tests/tracking/writer.test.ts`

**Step 1: Write the failing test**

```typescript
// Add to tests/tracking/writer.test.ts

describe('appendRunEvent', () => {
  const testBase = `/tmp/opennewma-test-events-${Date.now()}`;

  afterEach(() => {
    if (existsSync(testBase)) rmSync(testBase, { recursive: true });
  });

  it('appends event as JSON line to events.jsonl', () => {
    const dir = ensureRunDir(testBase, 'session-004');
    appendRunEvent(dir, {
      timestamp: new Date().toISOString(),
      type: 'delegation',
      agent: 'explorer',
      detail: 'delegated search task',
    });
    const content = readFileSync(join(dir, 'events.jsonl'), 'utf8');
    const lines = content.trim().split('\n');
    expect(lines.length).toBe(1);
    const event = JSON.parse(lines[0]);
    expect(event.type).toBe('delegation');
    expect(event.agent).toBe('explorer');
  });

  it('appends multiple events as separate lines', () => {
    const dir = ensureRunDir(testBase, 'session-005');
    appendRunEvent(dir, {
      timestamp: new Date().toISOString(),
      type: 'plan',
      detail: 'started plan',
    });
    appendRunEvent(dir, {
      timestamp: new Date().toISOString(),
      type: 'error',
      detail: 'something failed',
    });
    const content = readFileSync(join(dir, 'events.jsonl'), 'utf8');
    expect(content.trim().split('\n').length).toBe(2);
  });
});
```

**Step 2: Run test to verify it fails**

Run: `bun test tests/tracking/writer.test.ts`
Expected: FAIL — appendRunEvent is not defined

**Step 3: Implement appendRunEvent**

Add to `src/tracking/writer.ts`:

```typescript
import { appendFileSync } from 'node:fs';

export function appendRunEvent(runDir: string, event: RunEvent): void {
  const filePath = join(runDir, 'events.jsonl');
  appendFileSync(filePath, JSON.stringify(event) + '\n');
}
```

**Step 4: Run test to verify it passes**

Run: `bun test tests/tracking/writer.test.ts`
Expected: PASS

**Step 5: Commit**

```bash
git add src/tracking/writer.ts tests/tracking/writer.test.ts
git commit -m "feat: add events.jsonl append writer"
```

---

### Task 5.5: Add warning-and-continue for tracking write failures

**Files:**
- Create: `src/tracking/safe-writer.ts`
- Create: `tests/tracking/safe-writer.test.ts`

**Step 1: Write the failing test**

```typescript
// tests/tracking/safe-writer.test.ts
import { describe, expect, it } from 'bun:test';
import { safeWriteRunSummary, safeAppendRunEvent } from '../../src/tracking/safe-writer';
import { createEmptyRunSummary } from '../../src/tracking/types';

describe('safe-writer', () => {
  it('safeWriteRunSummary returns warning instead of throwing', () => {
    const result = safeWriteRunSummary('/nonexistent/path/xyz', createEmptyRunSummary('test'));
    expect(result.ok).toBe(false);
    expect(result.warning).toBeTruthy();
  });

  it('safeAppendRunEvent returns warning instead of throwing', () => {
    const result = safeAppendRunEvent('/nonexistent/path/xyz', {
      timestamp: new Date().toISOString(),
      type: 'plan',
      detail: 'test',
    });
    expect(result.ok).toBe(false);
    expect(result.warning).toBeTruthy();
  });
});
```

**Step 2: Run test to verify it fails**

Run: `bun test tests/tracking/safe-writer.test.ts`
Expected: FAIL — module not found

**Step 3: Implement safe-writer**

```typescript
// src/tracking/safe-writer.ts
import { writeRunSummary, appendRunEvent } from './writer';
import type { RunSummary, RunEvent } from './types';

interface SafeWriteResult {
  ok: boolean;
  warning?: string;
}

export function safeWriteRunSummary(
  runDir: string,
  summary: RunSummary,
): SafeWriteResult {
  try {
    writeRunSummary(runDir, summary);
    return { ok: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return { ok: false, warning: `运行追踪写入失败: ${msg}` };
  }
}

export function safeAppendRunEvent(
  runDir: string,
  event: RunEvent,
): SafeWriteResult {
  try {
    appendRunEvent(runDir, event);
    return { ok: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return { ok: false, warning: `运行追踪事件写入失败: ${msg}` };
  }
}
```

**Step 4: Run test to verify it passes**

Run: `bun test tests/tracking/safe-writer.test.ts`
Expected: PASS

**Step 5: Commit**

```bash
git add src/tracking/safe-writer.ts tests/tracking/safe-writer.test.ts
git commit -m "feat: add safe-writer with warning-and-continue on failure"
```

---

### Task 5.6: Wire run tracking into plugin lifecycle

**Files:**
- Create: `src/tracking/lifecycle.ts`
- Create: `tests/tracking/lifecycle.test.ts`

**Step 1: Write the failing test**

```typescript
// tests/tracking/lifecycle.test.ts
import { describe, expect, it, afterEach } from 'bun:test';
import { existsSync, rmSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { startRunTracking, type RunTrackingContext } from '../../src/tracking/lifecycle';

describe('startRunTracking', () => {
  const testBase = `/tmp/opennewma-test-lifecycle-${Date.now()}`;

  afterEach(() => {
    if (existsSync(testBase)) rmSync(testBase, { recursive: true });
  });

  it('creates context with run dir and initial summary', () => {
    const ctx = startRunTracking({
      baseDir: testBase,
      sessionId: 'lifecycle-test-001',
      language: 'zh-CN',
      preset: 'openai',
    });
    expect(ctx.runDir).toMatch(/lifecycle-test-001$/);
    expect(existsSync(join(ctx.runDir, 'run.json'))).toBe(true);
  });
});
```

**Step 2: Run test to verify it fails**

Run: `bun test tests/tracking/lifecycle.test.ts`
Expected: FAIL — module not found

**Step 3: Implement lifecycle**

```typescript
// src/tracking/lifecycle.ts
import { ensureRunDir, writeRunSummary } from './writer';
import { createEmptyRunSummary, type RunSummary } from './types';

export interface RunTrackingContext {
  runDir: string;
  summary: RunSummary;
}

export interface StartTrackingOptions {
  baseDir: string;
  sessionId: string;
  language: string;
  preset?: string;
}

export function startRunTracking(opts: StartTrackingOptions): RunTrackingContext {
  const runDir = ensureRunDir(opts.baseDir, opts.sessionId);
  const summary = createEmptyRunSummary(opts.sessionId);
  summary.configSummary = {
    language: opts.language,
    preset: opts.preset,
  };
  writeRunSummary(runDir, summary);
  return { runDir, summary };
}
```

**Step 4: Run test to verify it passes**

Run: `bun test tests/tracking/lifecycle.test.ts`
Expected: PASS

**Step 5: Commit**

```bash
git add src/tracking/lifecycle.ts tests/tracking/lifecycle.test.ts
git commit -m "feat: add run tracking lifecycle management"
```

---

## 6. Documentation

### Task 6.1: Create AGENTS.md with oh-my-opennewma conventions

**Files:**
- Create: `AGENTS.md`
- Reference: `docs/examples/oh-my-opencode-slim/AGENTS.md`

**Step 1: Write AGENTS.md**

Adapt from omo-slim AGENTS.md:
- Replace all `oh-my-opencode-slim` with `oh-my-opennewma`
- Add bilingual agent section
- Add codegraph dependency note
- Add run tracking section
- Keep same code style conventions (Biome, TypeScript strict, 80 column, 2 space)

**Step 2: Commit**

```bash
git add AGENTS.md
git commit -m "docs: add AGENTS.md with oh-my-opennewma conventions"
```

---

### Task 6.2: Create README.md with installation and configuration docs

**Files:**
- Create: `README.md`
- Reference: `docs/examples/oh-my-opencode-slim/README.md`

**Step 1: Write README.md**

Include sections:
- **这是什么**: oh-my-opennewma 介绍，面向中国用户的定位
- **快速开始**: 安装命令
- **配置**: `oh-my-opennewma.json` 说明，language 字段，codegraph 设置
- **双语 Agent**: zh-CN/en Agent 列表和说明
- **Codegraph**: 必需外部依赖，安装和初始化
- **运行追踪**: `.oh-my-opennewma/runs/` 说明
- **迁移说明**: 从 omo-slim 迁移的注意事项
- **MVP 边界**: 当前支持 vs 未来阶段

**Step 2: Commit**

```bash
git add README.md
git commit -m "docs: add README with installation, config, and migration docs"
```

---

### Task 6.3: Document MVP boundary and Phase 2-4 roadmap

**Files:**
- Create: `docs/ROADMAP.md`

**Step 1: Write ROADMAP.md**

```markdown
# oh-my-opennewma 产品路线图

## MVP (Phase 1) — 当前版本
- [x] 插件基础架构 (fork from omo-slim)
- [x] 新品牌标识 oh-my-opennewma
- [x] 双语 Agent (zh-CN / en)
- [x] Codegraph 外部依赖检查
- [x] 项目本地运行追踪

## Phase 2 — 工作流运行时 (未实现)
- YAML 工作流引擎
- 工作流编辑器和验证

## Phase 3 — 可观测性与评审 (未实现)
- 可观测性仪表板
- 日报生成
- 调度器集成

## Phase 4 — 学习循环 (未实现)
- 跨项目学习
- 模式复用
```

**Step 2: Commit**

```bash
git add docs/ROADMAP.md
git commit -m "docs: add product roadmap with MVP boundary"
```

---

## 7. Verification

### Task 7.1: Run full test suite and typecheck

**Step 1: Run typecheck**

Run: `bun run typecheck`
Expected: 0 errors

**Step 2: Run all tests**

Run: `bun test`
Expected: All tests pass

**Step 3: Run lint**

Run: `bun run check`
Expected: No errors

**Step 4: Fix any issues found**

Address type errors, test failures, lint warnings.

**Step 5: Commit**

```bash
git commit -m "chore: fix typecheck, test, and lint issues"
```

---

### Task 7.2: Verify schema generation

**Step 1: Regenerate schema**

Run: `bun run generate-schema`
Expected: `Generated oh-my-opennewma.schema.json`

**Step 2: Verify schema content**

Run: `grep -c "oh-my-opennewma" oh-my-opennewma.schema.json`
Expected: count > 0

**Step 3: Verify no omo-slim references in schema**

Run: `grep "oh-my-opencode-slim" oh-my-opennewma.schema.json`
Expected: no output

---

### Task 7.3: Search for stale brand references

**Step 1: Search src/ for stale omo-slim references**

Run: `grep -r "oh-my-opencode-slim" src/ || echo "CLEAN"`
Expected: "CLEAN"

**Step 2: Search src/ for stale codemap references**

Run: `grep -ri "codemap" src/ || echo "CLEAN"`
Expected: "CLEAN"

**Step 3: Fix any stale references found**

Replace with correct brand names or remove.

**Step 4: Commit**

```bash
git commit -m "chore: remove stale omo-slim and codemap references"
```

---

### Task 7.4: Integration smoke test

**Step 1: Build the project**

Run: `bun run build`
Expected: Build succeeds

**Step 2: Run CLI help**

Run: `bun run dist/cli/index.js --help`
Expected: Help text with `oh-my-opennewma` branding

**Step 3: Run doctor**

Run: `bun run dist/cli/index.js doctor`
Expected: Doctor output with codegraph check and legacy config check

**Step 4: Verify run tracking creates files**

Create a test config, start plugin, verify `.oh-my-opennewma/runs/` is created.

**Step 5: Record verification notes**

Write findings to `docs/verification-notes.md`.

---

### Task 7.5: Final review and milestone tag

**Step 1: Review all changed files**

Run: `git diff --stat main`
Review file count and scope.

**Step 2: Verify test coverage**

Run: `bun test 2>&1 | tail -5`
Check total test count and all passing.

**Step 3: Tag milestone**

```bash
git tag -a v0.1.0-mvp -m "oh-my-opennewma MVP: fork foundation, bilingual agents, codegraph, run tracking"
```

---

## Summary

| Section | Tasks | Est. Time |
|---------|-------|-----------|
| 1. Fork Foundation | 11 tasks (~55 steps) | ~3h |
| 2. Configuration Contract | 5 tasks (~25 steps) | ~1.5h |
| 3. Bilingual Agents | 5 tasks (~25 steps) | ~1.5h |
| 4. Codegraph Dependency | 3 tasks (~15 steps) | ~1h |
| 5. Run Tracking | 6 tasks (~30 steps) | ~2h |
| 6. Documentation | 3 tasks (~6 steps) | ~45m |
| 7. Verification | 5 tasks (~15 steps) | ~45m |
| **Total** | **38 tasks (~171 steps)** | **~10.5h** |
