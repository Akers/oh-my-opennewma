/**
 * Agent prompt composition for workflow nodes.
 *
 * Composes the final prompt for agent node execution in a
 * fixed order that preserves the agent's native role while
 * adding workflow context, delegation background, command
 * prompts, and user personalization.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { WorkflowNode } from './schema';
import type { WorkflowDefinition } from './schema';
import { substituteOutputReferences, substituteParamReferences } from './dag';

/** Command loader function signature */
export type CommandLoader = (commandName: string) => string | null;

/**
 * Structural delimiters used in prompt composition.
 * These must be escaped in upstream outputs to prevent forgery.
 */
const STRUCTURAL_DELIMITERS = [
  /---SECTION---/g,
  /===BOUNDARY===/g,
  /<\/?(?:delegation_context|working_files|status_report|command_prompt|node_prompt)>/g,
] as const;

/**
 * Escape structural delimiters in text to prevent upstream output
 * from forging prompt structure tags.
 *
 * Replaces known delimiter patterns with harmless alternatives
 * so injected content cannot break prompt section boundaries.
 */
export function escapeStructuralDelimiters(text: string): string {
  let escaped = text;
  for (const pattern of STRUCTURAL_DELIMITERS) {
    // Reset lastIndex for global regex
    pattern.lastIndex = 0;
    escaped = escaped.replace(
      pattern,
      (match) =>
        match
          .replace(/</g, '\\x3C')
          .replace(/>/g, '\\x3E')
          .replace(/-/g, '\\x2D')
          .replace(/=/g, '\\x3D'),
    );
  }
  return escaped;
}

/** Composed prompt sections */
export interface ComposedPrompt {
  /** Full composed prompt text */
  full: string;
  /** Individual sections for debugging */
  sections: {
    delegationContext: string;
    workingFiles: string;
    statusReport: string;
    commandPrompt: string;
    nodePrompt: string;
  };
}

/**
 * Create a command loader that reads from filesystem directories.
 *
 * Searches directories in order: project-level, user-level,
 * then bundled. Returns the first match found.
 */
export function createFilesystemCommandLoader(
  commandDirs: string[],
): CommandLoader {
  return (commandName: string): string | null => {
    // Sanitize command name to prevent path traversal
    if (
      !commandName ||
      /[/\\]/.test(commandName) ||
      commandName.startsWith('.')
    ) {
      return null;
    }

    const fileName = `${commandName}.md`;
    for (const dir of commandDirs) {
      const filePath = join(dir, fileName);
      if (existsSync(filePath)) {
        try {
          return readFileSync(filePath, 'utf-8');
        } catch {
          continue;
        }
      }
    }
    return null;
  };
}

/**
 * Compose the final prompt for an agent node.
 *
 * The prompt is assembled in a fixed order:
 * 1. Agent native prompt (not included here — handled by provider)
 * 2. Delegation context (workflow name, node role, upstream status)
 * 3. Working files guidance
 * 4. Status report instructions
 * 5. Command prompt (from commands/<name>.md)
 * 6. Node prompt (user personalization from workflow YAML)
 *
 * The agent's native prompt is NOT included here because it
 * is managed by the host CodingAgent. This function produces
 * the appended workflow context only.
 */
export function composeAgentPrompt(
  workflow: WorkflowDefinition,
  node: WorkflowNode,
  upstreamOutputs: Map<string, unknown>,
  params: Record<string, unknown>,
  commandLoader: CommandLoader,
): ComposedPrompt {
  // Section 2: Delegation context
  const delegationContext = buildDelegationContext(workflow, node);

  // Section 3: Working files
  const workingFiles = buildWorkingFilesGuidance(workflow, params);

  // Section 4: Status report
  const statusReport = buildStatusReportInstructions(node);

  // Section 5: Command prompt
  const commandPrompt = loadCommandPrompt(node, commandLoader);

  // Section 6: Node prompt with substitutions
  // Escape upstream outputs before substitution to prevent
  // structural delimiter forgery in the final prompt
  const nodePrompt = resolveNodePrompt(
    node,
    upstreamOutputs,
    params,
    true,
  );

  const sections = {
    delegationContext,
    workingFiles,
    statusReport,
    commandPrompt,
    nodePrompt,
  };

  const full = [
    delegationContext,
    workingFiles,
    statusReport,
    commandPrompt,
    nodePrompt,
  ]
    .filter(Boolean)
    .join('\n\n');

  return { full, sections };
}

/**
 * Build the delegation context section.
 */
function buildDelegationContext(
  workflow: WorkflowDefinition,
  node: WorkflowNode,
): string {
  const lines = [
    `<delegation_context>`,
    `你正在执行 workflow: ${workflow.name}.`,
    `当前节点: ${node.id}.`,
  ];

  if (node.depends_on && node.depends_on.length > 0) {
    const deps = node.depends_on.join(', ');
    lines.push(
      `上游节点 ${deps} 已完成，输出可通过引用内容理解。`,
    );
  }

  if (workflow.description) {
    lines.push(`工作流目标: ${workflow.description}`);
  }

  lines.push(`</delegation_context>`);
  return lines.join('\n');
}

/**
 * Build working files guidance.
 */
function buildWorkingFilesGuidance(
  workflow: WorkflowDefinition,
  params: Record<string, unknown>,
): string {
  const target = params.target
    ? String(params.target)
    : undefined;
  const lines = ['<working_files>'];

  if (target) {
    lines.push(
      `只读取和修改与 ${target} 相关的文件。`,
    );
    lines.push('如果需要扩大范围，先在状态汇报中说明原因。');
  } else {
    lines.push('只读取和修改与当前任务直接相关的文件。');
    lines.push('如果需要扩大范围，先在状态汇报中说明原因。');
  }

  lines.push('</working_files>');
  return lines.join('\n');
}

/**
 * Build status report instructions.
 */
function buildStatusReportInstructions(
  _node: WorkflowNode,
): string {
  return `<status_report>
执行过程中按阶段汇报：已读取上下文、已完成分析、发现风险、需要用户确认。
</status_report>`;
}

/**
 * Load command prompt if a command is specified.
 */
function loadCommandPrompt(
  node: WorkflowNode,
  commandLoader: CommandLoader,
): string {
  const commandName = (node as Record<string, unknown>).command as
    | string
    | undefined;
  if (!commandName) return '';

  const content = commandLoader(commandName);
  if (!content) return '';

  return `<command_prompt>\n${content}\n</command_prompt>`;
}

/**
 * Resolve node prompt with output and param substitutions.
 */
function resolveNodePrompt(
  node: WorkflowNode,
  upstreamOutputs: Map<string, unknown>,
  params: Record<string, unknown>,
  escapeOutput: boolean = false,
): string {
  const raw = node.prompt ?? '';
  if (!raw) return '';

  let resolved = substituteOutputReferences(raw, upstreamOutputs);
  resolved = substituteParamReferences(resolved, params);

  // Escape structural delimiters in the final resolved prompt
  // to prevent upstream output from forging section boundaries
  if (escapeOutput) {
    resolved = escapeStructuralDelimiters(resolved);
  }

  return `<node_prompt>\n${resolved}\n</node_prompt>`;
}
