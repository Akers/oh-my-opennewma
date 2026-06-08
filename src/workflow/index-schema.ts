/**
 * Workflow index schema validation.
 *
 * Defines Zod schemas for the workflow index.yaml file that
 * advertises reusable workflows for matching and routing.
 */
import { z } from 'zod';

// ── Workflow Trigger ──────────────────────────────────────────

/** Schema for workflow trigger definitions */
export const WorkflowTriggerSchema = z.object({
  slash_commands: z.array(z.string()).default([]),
  phrases: z.array(z.string()).default([]),
});

/** Workflow trigger configuration */
export type WorkflowTrigger = z.infer<typeof WorkflowTriggerSchema>;

// ── Workflow Safety ───────────────────────────────────────────

/** Schema for workflow safety declarations */
export const WorkflowSafetySchema = z.object({
  requires_approval: z.boolean().default(false),
  mutates_workspace: z.boolean().default(false),
});

/** Workflow safety configuration */
export type WorkflowSafety = z.infer<typeof WorkflowSafetySchema>;

// ── Workflow Index Item ───────────────────────────────────────

/** Schema for a single workflow entry in the index */
export const WorkflowIndexItemSchema = z.object({
  name: z.string().min(1),
  file: z.string().min(1),
  description: z.string().default(''),
  tags: z.array(z.string()).default([]),
  triggers: WorkflowTriggerSchema.default({}),
  when_to_use: z.array(z.string()).default([]),
  when_not_to_use: z.array(z.string()).default([]),
  inputs: z
    .object({
      required: z.array(z.string()).default([]),
      optional: z.array(z.string()).default([]),
    })
    .default({}),
  agent_preferences: z.array(z.string()).default([]),
  safety: WorkflowSafetySchema.default({}),
  enabled: z.boolean().default(true),
});

/** A single workflow entry in the index */
export type WorkflowIndexItem = z.infer<typeof WorkflowIndexItemSchema>;

// ── Workflow Index ────────────────────────────────────────────

/** Schema for the complete workflow index */
export const WorkflowIndexSchema = z.object({
  version: z.literal(1),
  updated_at: z.string().optional(),
  workflows: z.array(WorkflowIndexItemSchema).default([]),
});

/** The complete workflow index */
export type WorkflowIndex = z.infer<typeof WorkflowIndexSchema>;

// ── Parse Helpers ─────────────────────────────────────────────

/**
 * Parse and validate a workflow index from unknown input.
 * @throws ZodError if validation fails
 */
export function parseWorkflowIndex(input: unknown): WorkflowIndex {
  return WorkflowIndexSchema.parse(input);
}

/**
 * Safely parse a workflow index, returning a result object.
 */
export function safeParseWorkflowIndex(
  input: unknown,
): z.SafeParseReturnType<unknown, WorkflowIndex> {
  return WorkflowIndexSchema.safeParse(input);
}
