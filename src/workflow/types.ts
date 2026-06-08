/**
 * Shared types for the workflow runtime.
 *
 * These types define runtime-specific vocabulary used across workflow
 * execution, discovery, and event modules. Schema-derived types
 * (NodeType, TriggerRule, ContextMode, WorkflowNode, WorkflowDefinition)
 * are exported from schema.ts via z.infer as the single source of truth.
 */

/** Workflow run status values */
export type WorkflowRunStatus =
  | 'pending'
  | 'running'
  | 'paused'
  | 'completed'
  | 'failed'
  | 'cancelled';

/** Individual workflow node status values */
export type WorkflowNodeStatus =
  | 'pending'
  | 'running'
  | 'completed'
  | 'failed'
  | 'skipped'
  | 'cancelled';

/** Workflow discovery root priority */
export type WorkflowRootKind = 'bundled' | 'user' | 'project';

/** Injectable YAML parser function signature */
export type YamlParser = (content: string) => unknown;

/** Injectable file reader function signature */
export type FileReader = (path: string) => string;
