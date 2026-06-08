/**
 * Workflow event emission and integration with run tracking.
 *
 * Emits structured workflow events to the run tracking system
 * and provides event type definitions for the workflow lifecycle.
 */
import type { TrackingContext } from '../tracking/lifecycle';
import { trackEvent } from '../tracking/lifecycle';

/** Workflow event types */
export type WorkflowEventType =
  | 'workflow_started'
  | 'workflow_completed'
  | 'workflow_failed'
  | 'workflow_cancelled'
  | 'node_started'
  | 'node_completed'
  | 'node_failed'
  | 'node_skipped'
  | 'approval_requested'
  | 'approval_received'
  | 'workflow_artifact'
  | 'workflow_saved';

/** Workflow event payload */
export interface WorkflowEventPayload {
  /** Unique run identifier */
  runId: string;
  /** Event type */
  type: WorkflowEventType;
  /** Workflow name */
  workflow: string;
  /** Node ID (for node events) */
  nodeId?: string;
  /** Timestamp */
  ts: string;
  /** Additional data */
  [key: string]: unknown;
}

/**
 * Emit a workflow event to the run tracking system.
 *
 * @param ctx - Tracking context for the current session
 * @param payload - Event payload
 * @returns true if event was written successfully
 */
export function emitWorkflowEvent(
  ctx: TrackingContext,
  payload: Omit<WorkflowEventPayload, 'ts'>,
): boolean {
  return trackEvent(ctx, `workflow:${payload.type}`, {
    ...payload,
    ts: new Date().toISOString(),
  });
}

/**
 * Emit a workflow-started event.
 */
export function emitWorkflowStarted(
  ctx: TrackingContext,
  runId: string,
  workflow: string,
  workflowFile: string,
): boolean {
  return emitWorkflowEvent(ctx, {
    runId,
    type: 'workflow_started',
    workflow,
    workflowFile,
  });
}

/**
 * Emit a workflow-completed event.
 */
export function emitWorkflowCompleted(
  ctx: TrackingContext,
  runId: string,
  workflow: string,
  durationMs: number,
): boolean {
  return emitWorkflowEvent(ctx, {
    runId,
    type: 'workflow_completed',
    workflow,
    durationMs,
  });
}

/**
 * Emit a workflow-failed event.
 */
export function emitWorkflowFailed(
  ctx: TrackingContext,
  runId: string,
  workflow: string,
  error: string,
  failedNodeId?: string,
): boolean {
  return emitWorkflowEvent(ctx, {
    runId,
    type: 'workflow_failed',
    workflow,
    error,
    failedNodeId,
  });
}

/**
 * Emit a node-started event.
 */
export function emitNodeStarted(
  ctx: TrackingContext,
  runId: string,
  workflow: string,
  nodeId: string,
  nodeType: string,
): boolean {
  return emitWorkflowEvent(ctx, {
    runId,
    type: 'node_started',
    workflow,
    nodeId,
    nodeType,
  });
}

/**
 * Emit a node-completed event.
 */
export function emitNodeCompleted(
  ctx: TrackingContext,
  runId: string,
  workflow: string,
  nodeId: string,
  durationMs: number,
  outputSummary?: string,
): boolean {
  return emitWorkflowEvent(ctx, {
    runId,
    type: 'node_completed',
    workflow,
    nodeId,
    durationMs,
    outputSummary,
  });
}

/**
 * Emit a node-failed event.
 */
export function emitNodeFailed(
  ctx: TrackingContext,
  runId: string,
  workflow: string,
  nodeId: string,
  error: string,
  durationMs?: number,
): boolean {
  return emitWorkflowEvent(ctx, {
    runId,
    type: 'node_failed',
    workflow,
    nodeId,
    error,
    durationMs,
  });
}

/**
 * Emit an approval-requested event.
 */
export function emitApprovalRequested(
  ctx: TrackingContext,
  runId: string,
  workflow: string,
  nodeId: string,
): boolean {
  return emitWorkflowEvent(ctx, {
    runId,
    type: 'approval_requested',
    workflow,
    nodeId,
  });
}

/**
 * Emit a workflow-saved event.
 */
export function emitWorkflowSaved(
  ctx: TrackingContext,
  runId: string,
  workflow: string,
  savedFile: string,
): boolean {
  return emitWorkflowEvent(ctx, {
    runId,
    type: 'workflow_saved',
    workflow,
    savedFile,
  });
}

/**
 * Emit a workflow-cancelled event.
 */
export function emitWorkflowCancelled(
  ctx: TrackingContext,
  runId: string,
  workflow: string,
  reason: string,
): boolean {
  return emitWorkflowEvent(ctx, {
    runId,
    type: 'workflow_cancelled',
    workflow,
    reason,
  });
}

/**
 * Emit a node-skipped event.
 */
export function emitNodeSkipped(
  ctx: TrackingContext,
  runId: string,
  workflow: string,
  nodeId: string,
  reason: string,
): boolean {
  return emitWorkflowEvent(ctx, {
    runId,
    type: 'node_skipped',
    workflow,
    nodeId,
    reason,
  });
}

/**
 * Emit an approval-received event.
 *
 * Fired when a user responds to an approval request
 * (either approving or rejecting).
 */
export function emitApprovalReceived(
  ctx: TrackingContext,
  runId: string,
  workflow: string,
  nodeId: string,
  action: 'approve' | 'reject' | 'modify',
): boolean {
  return emitWorkflowEvent(ctx, {
    runId,
    type: 'approval_received',
    workflow,
    nodeId,
    action,
  });
}
