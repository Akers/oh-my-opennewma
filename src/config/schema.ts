import { z } from 'zod';

// ── Language ──────────────────────────────────────────────────

export const LanguageSchema = z.enum(['zh-CN', 'en']);

// ── Codegraph ─────────────────────────────────────────────────

export const CodegraphConfigSchema = z.object({
  enabled: z.boolean().default(true),
  path: z.string().optional(),
});

// ── Run Tracking ──────────────────────────────────────────────

export const RunTrackingConfigSchema = z.object({
  enabled: z.boolean().default(true),
  dir: z.string().optional(),
});

// ── Plugin Config (top-level) ─────────────────────────────────

export const PluginConfigSchema = z.object({
  $schema: z.string().optional(),
  language: LanguageSchema.default('zh-CN'),
  codegraph: CodegraphConfigSchema.default({}),
  runTracking: RunTrackingConfigSchema.default({}),
  future: z.record(z.string(), z.unknown()).optional(),
});

// ── Inferred types ────────────────────────────────────────────

export type PluginConfig = z.infer<typeof PluginConfigSchema>;
export type Language = z.infer<typeof LanguageSchema>;
export type CodegraphConfig = z.infer<typeof CodegraphConfigSchema>;
export type RunTrackingConfig = z.infer<typeof RunTrackingConfigSchema>;

// ── Helpers ───────────────────────────────────────────────────

export function parsePluginConfig(input: unknown): PluginConfig {
  return PluginConfigSchema.parse(input);
}

export function safeParsePluginConfig(
  input: unknown,
): z.SafeParseReturnType<unknown, PluginConfig> {
  return PluginConfigSchema.safeParse(input);
}
