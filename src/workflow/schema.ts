/**
 * Workflow YAML schema validation.
 *
 * Defines Zod schemas for workflow YAML definitions including
 * metadata, triggers, parameters, nodes, dependencies, safety
 * limits, and outputs.
 */
import { z } from 'zod';

// ── Node Retry ────────────────────────────────────────────────

/** Schema for node retry configuration */
export const NodeRetrySchema = z.object({
  max_attempts: z.number().int().min(0).default(2),
  delay_ms: z.number().int().min(0).default(3000),
  timeout_ms: z.number().int().min(0).default(120000),
});

/** Retry configuration for a workflow node */
export type NodeRetry = z.infer<typeof NodeRetrySchema>;

// ── Workflow Params ───────────────────────────────────────────

/** Schema for individual workflow parameter definition */
export const WorkflowParamSchema = z.object({
  type: z.string().default('string'),
  required: z.boolean().default(false),
  default: z.unknown().optional(),
});

/** A single workflow parameter */
export type WorkflowParam = z.infer<typeof WorkflowParamSchema>;

/** Schema for workflow parameters map */
export const WorkflowParamsSchema = z.record(
  z.string(),
  WorkflowParamSchema,
);

// ── Workflow Metadata ─────────────────────────────────────────

/** Schema for workflow metadata */
export const WorkflowMetadataSchema = z.object({
  indexable: z.boolean().default(true),
  created_by: z.string().default('user'),
  saved_from_tmp: z.boolean().default(false),
  tmp: z.boolean().default(false),
  session_id: z.string().optional(),
  created_from_prompt: z.string().optional(),
  created_at: z.string().optional(),
});

/** Workflow metadata */
export type WorkflowMetadata = z.infer<typeof WorkflowMetadataSchema>;

// ── Workflow Node ─────────────────────────────────────────────

/** Schema for trigger rule values */
export const TriggerRuleSchema = z.enum([
  'all_success',
  'one_success',
  'none_failed_min_one_success',
  'all_done',
]);

/** Trigger rule type (inferred from schema) */
export type TriggerRule = z.infer<typeof TriggerRuleSchema>;

/** Schema for context mode values */
export const ContextModeSchema = z.enum(['fresh', 'shared', 'persisted']);

/** Context mode type (inferred from schema) */
export type ContextMode = z.infer<typeof ContextModeSchema>;

/** Schema for node type values */
export const NodeTypeSchema = z.enum([
  'agent',
  'skill',
  'script',
  'shell',
  'approval',
  'loop',
  'router',
  'workflow',
]);

/** Node type (inferred from schema) */
export type NodeType = z.infer<typeof NodeTypeSchema>;

/** Common fields shared by all node types */
const NodeCommonSchema = {
  id: z.string().min(1),
  type: NodeTypeSchema,
  depends_on: z.array(z.string()).default([]),
  when: z.string().optional(),
  trigger_rule: TriggerRuleSchema.default('all_success'),
  agent: z.string().optional(),
  command: z.string().optional(),
  context: ContextModeSchema.default('fresh'),
  prompt: z.string().optional(),
  output_schema: z.record(z.string(), z.unknown()).optional(),
  allowed_tools: z.array(z.string()).optional(),
  denied_tools: z.array(z.string()).optional(),
  skills: z.array(z.string()).optional(),
  retry: NodeRetrySchema.optional(),
  timeout_ms: z.number().int().min(0).optional(),
  idle_timeout_ms: z.number().int().min(0).optional(),
  always_run: z.boolean().default(false),
};

/** Schema for agent nodes */
const AgentNodeSchema = z.object({
  ...NodeCommonSchema,
  type: z.literal('agent'),
  agent: z.string().min(1),
});

/** Schema for script nodes */
const ScriptNodeSchema = z.object({
  ...NodeCommonSchema,
  type: z.literal('script'),
  script: z.string().min(1),
});

/** Schema for shell nodes */
const ShellNodeSchema = z.object({
  ...NodeCommonSchema,
  type: z.literal('shell'),
  command: z.string().min(1),
});

/** Schema for approval nodes */
const ApprovalNodeSchema = z.object({
  id: z.string().min(1),
  type: z.literal('approval'),
  depends_on: z.array(z.string()).default([]),
  when: z.string().optional(),
  trigger_rule: TriggerRuleSchema.default('all_success'),
  prompt: z.string().optional(),
  always_run: z.boolean().default(false),
});

/** Schema for skill nodes */
const SkillNodeSchema = z.object({
  ...NodeCommonSchema,
  type: z.literal('skill'),
  skill: z.string().min(1),
});

/** Schema for loop nodes */
const LoopNodeSchema = z.object({
  ...NodeCommonSchema,
  type: z.literal('loop'),
  condition: z.string().min(1),
  // z.lazy return type annotation breaks circular type inference
  // (LoopNode → WorkflowNodeSchema → LoopNode)
  nodes: z.lazy((): z.ZodArray<z.ZodTypeAny> => z.array(WorkflowNodeSchema)).optional(),
});

/** Schema for router nodes */
const RouterNodeSchema = z.object({
  ...NodeCommonSchema,
  type: z.literal('router'),
  routes: z.record(z.string(), z.string()),
});

/** Schema for workflow (nested call) nodes */
const WorkflowCallNodeSchema = z.object({
  ...NodeCommonSchema,
  type: z.literal('workflow'),
  workflow: z.string().min(1),
});

/** Discriminated union schema for all workflow node types */
export const WorkflowNodeSchema = z.discriminatedUnion('type', [
  AgentNodeSchema,
  ScriptNodeSchema,
  ShellNodeSchema,
  ApprovalNodeSchema,
  SkillNodeSchema,
  LoopNodeSchema,
  RouterNodeSchema,
  WorkflowCallNodeSchema,
]);

/** A workflow node definition */
export type WorkflowNode = z.infer<typeof WorkflowNodeSchema>;

// ── Workflow Definition ───────────────────────────────────────

/** Schema for a complete workflow definition */
export const WorkflowSchema = z.object({
  version: z.literal(1),
  name: z
    .string()
    .min(1)
    .regex(
      /^[a-z][a-z0-9-]*$/,
      'Workflow name must be kebab-case starting with a letter',
    ),
  description: z.string().optional(),
  max_concurrency: z.number().int().min(1).max(32).default(4),
  max_nodes: z.number().int().min(1).max(200).default(50),
  timeout_ms: z.number().int().min(0).default(1800000),
  metadata: WorkflowMetadataSchema.default({}),
  params: WorkflowParamsSchema.default({}),
  nodes: z.array(WorkflowNodeSchema).min(1),
});

/** A complete workflow definition */
export type WorkflowDefinition = z.infer<typeof WorkflowSchema>;

// ── Parse Helpers ─────────────────────────────────────────────

/**
 * Parse and validate a workflow definition from unknown input.
 * @throws ZodError if validation fails
 */
export function parseWorkflowYaml(input: unknown): WorkflowDefinition {
  return WorkflowSchema.parse(input);
}

/**
 * Safely parse a workflow definition, returning a result object.
 */
export function safeParseWorkflowYaml(
  input: unknown,
): z.SafeParseReturnType<unknown, WorkflowDefinition> {
  return WorkflowSchema.safeParse(input);
}
