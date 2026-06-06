import { type PluginConfig, PluginConfigSchema } from './schema';

export interface ValidationIssue {
  field: string;
  message: string;
}

export interface ValidationResult {
  valid: boolean;
  config: PluginConfig | null;
  issues: ValidationIssue[];
}

const FIELD_LABELS: Record<string, string> = {
  language: '语言设置 (language)',
  codegraph: '代码图谱 (codegraph)',
  'codegraph.enabled': '代码图谱开关 (codegraph.enabled)',
  'codegraph.path': '代码图谱路径 (codegraph.path)',
  runTracking: '运行追踪 (runTracking)',
  'runTracking.enabled': '运行追踪开关 (runTracking.enabled)',
  'runTracking.dir': '运行追踪目录 (runTracking.dir)',
};

/**
 * Validate unknown input against the plugin config schema.
 * Returns field-specific 中文 (Chinese) error messages.
 */
export function validateConfig(input: unknown): ValidationResult {
  const result = PluginConfigSchema.safeParse(input);

  if (result.success) {
    return { valid: true, config: result.data, issues: [] };
  }

  const issues: ValidationIssue[] = result.error.issues.map((issue) => {
    const path = issue.path.join('.');
    const label = FIELD_LABELS[path] ?? path;
    return {
      field: path || 'root',
      message: `${label}: ${issue.message}`,
    };
  });

  return { valid: false, config: null, issues };
}

export type { PluginConfig };
export { PluginConfigSchema as ConfigSchema };
