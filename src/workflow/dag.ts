/**
 * DAG runtime executor for workflow nodes.
 *
 * Executes workflow nodes as a directed acyclic graph with
 * topological ordering, dependency tracking, concurrency control,
 * retries, timeouts, and trigger rule evaluation.
 */
import type { WorkflowDefinition, WorkflowNode } from './schema';
import type { TriggerRule } from './schema';
import type { WorkflowNodeStatus } from './types';

/** Result from executing a single node */
export interface NodeResult {
  /** The node ID */
  nodeId: string;
  /** Node execution status */
  status: WorkflowNodeStatus;
  /** Node output data */
  output?: unknown;
  /** Error message if failed */
  error?: string;
  /** Execution duration in milliseconds */
  durationMs: number;
  /** Number of retry attempts */
  attempts: number;
}

/** Callback for executing a node */
export type NodeExecutor = (
  node: WorkflowNode,
  context: NodeExecutionContext,
) => Promise<NodeResult>;

/** Context passed to node executors */
export interface NodeExecutionContext {
  /** The workflow definition */
  workflow: WorkflowDefinition;
  /** Outputs from completed upstream nodes */
  upstreamOutputs: Map<string, unknown>;
  /** Workflow-level parameters */
  params: Record<string, unknown>;
}

/** Runtime state for a workflow execution */
export interface DagRunState {
  /** Map of node ID to current status */
  nodeStatuses: Map<string, WorkflowNodeStatus>;
  /** Map of node ID to result */
  nodeResults: Map<string, NodeResult>;
  /** Set of node IDs currently running */
  runningNodes: Set<string>;
  /** Overall workflow status */
  workflowStatus: 'running' | 'completed' | 'failed' | 'cancelled';
}

/**
 * Calculate which nodes are ready to execute.
 *
 * A node is ready when all its dependencies have completed
 * successfully (or according to its trigger rule).
 */
export function calculateReadyNodes(
  workflow: WorkflowDefinition,
  state: DagRunState,
): WorkflowNode[] {
  const ready: WorkflowNode[] = [];

  for (const node of workflow.nodes) {
    // Skip if already processed or running
    const status = state.nodeStatuses.get(node.id);
    if (status === 'completed' || status === 'running') continue;

    // Skip always_run=false nodes that already failed or were skipped
    if (status === 'failed' || status === 'skipped') continue;

    // Check if all dependencies are resolved
    const deps = node.depends_on;
    const triggerRule = node.trigger_rule;

    if (!areDependenciesSatisfied(deps, triggerRule, state)) {
      continue;
    }

    ready.push(node);
  }

  return ready;
}

/**
 * Check if dependencies are satisfied according to trigger rule.
 */
function areDependenciesSatisfied(
  deps: string[],
  triggerRule: TriggerRule,
  state: DagRunState,
): boolean {
  if (deps.length === 0) return true;

  switch (triggerRule) {
    case 'all_success':
      return deps.every((d) => state.nodeStatuses.get(d) === 'completed');

    case 'one_success':
      return deps.some(
        (d) => state.nodeStatuses.get(d) === 'completed',
      );

    case 'none_failed_min_one_success': {
      const noneFailed = deps.every(
        (d) => state.nodeStatuses.get(d) !== 'failed',
      );
      const oneSuccess = deps.some(
        (d) => state.nodeStatuses.get(d) === 'completed',
      );
      return noneFailed && oneSuccess;
    }

    case 'all_done':
      return deps.every((d) => {
        const s = state.nodeStatuses.get(d);
        return (
          s === 'completed' ||
          s === 'failed' ||
          s === 'skipped'
        );
      });

    default:
      return false;
  }
}

/**
 * Check for write-scope conflicts between ready nodes.
 *
 * Returns the subset of ready nodes that can safely run
 * concurrently based on their declared write scopes.
 */
export function resolveConcurrency(
  readyNodes: WorkflowNode[],
  maxConcurrency: number,
  _nodeOutputs: Map<string, unknown>,
): WorkflowNode[] {
  // MVP: no write-scope declaration yet, just limit by count
  return readyNodes.slice(0, maxConcurrency);
}

/**
 * Create an initial DAG run state.
 */
export function createDagRunState(
  workflow: WorkflowDefinition,
): DagRunState {
  const state: DagRunState = {
    nodeStatuses: new Map(),
    nodeResults: new Map(),
    runningNodes: new Set(),
    workflowStatus: 'running',
  };

  for (const node of workflow.nodes) {
    state.nodeStatuses.set(node.id, 'pending');
  }

  return state;
}

/**
 * Mark a node as running.
 */
export function markNodeRunning(
  state: DagRunState,
  nodeId: string,
): void {
  state.nodeStatuses.set(nodeId, 'running');
  state.runningNodes.add(nodeId);
}

/**
 * Mark a node as completed with its result.
 */
export function markNodeCompleted(
  state: DagRunState,
  result: NodeResult,
): void {
  state.nodeStatuses.set(result.nodeId, result.status);
  state.nodeResults.set(result.nodeId, result);
  state.runningNodes.delete(result.nodeId);
}

/**
 * Check if all nodes have reached a terminal state.
 */
export function isDagComplete(state: DagRunState): boolean {
  for (const [, status] of state.nodeStatuses) {
    if (status === 'pending' || status === 'running') {
      return false;
    }
  }
  return true;
}

/**
 * Check if any critical failure has occurred.
 *
 * A critical failure is when a required node fails and no
 * downstream nodes can proceed. Detects three failure patterns:
 *
 * 1. A node has failed with no retries remaining
 * 2. A pending node is blocked: all its dependencies have
 *    failed/skipped and it can never become ready
 * 3. A running node is blocked because its dependencies
 *    have failed (should be caught on next tick)
 */
export function hasCriticalFailure(
  workflow: WorkflowDefinition,
  state: DagRunState,
): boolean {
  for (const node of workflow.nodes) {
    const status = state.nodeStatuses.get(node.id);

    // Pattern 1: Node has failed with no retries remaining
    if (status === 'failed') {
      return true;
    }

    // Pattern 2: Pending node whose dependencies can never be satisfied
    if (status === 'pending') {
      const deps = node.depends_on ?? [];
      const triggerRule = node.trigger_rule;

      if (deps.length > 0 && canDependenciesNeverSatisfy(deps, triggerRule, state)) {
        return true;
      }
    }
  }

  return false;
}

/**
 * Check if a set of dependencies can never be satisfied.
 *
 * Returns true when the dependency states make it impossible
 * for the trigger rule to ever become true.
 */
function canDependenciesNeverSatisfy(
  deps: string[],
  triggerRule: TriggerRule,
  state: DagRunState,
): boolean {
  const depStatuses = deps.map((d) => state.nodeStatuses.get(d));

  switch (triggerRule) {
    case 'all_success': {
      // Any failed/skipped dep means this can never succeed
      return depStatuses.some(
        (s) => s === 'failed' || s === 'skipped',
      );
    }

    case 'one_success': {
      // If at least one completed, it's still satisfiable
      // If all are terminal (failed/skipped) with none completed, blocked
      const hasCompleted = depStatuses.some((s) => s === 'completed');
      if (hasCompleted) return false;
      const allTerminal = depStatuses.every(
        (s) => s === 'failed' || s === 'skipped',
      );
      return allTerminal;
    }

    case 'all_done': {
      // all_done is satisfied when all deps reach terminal state
      // This can never be "blocked" per se, only waiting
      // But if all deps are terminal and none succeeded, the node
      // can still proceed with all_done rule
      return false;
    }

    case 'none_failed_min_one_success': {
      // Need at least one completed AND no failed
      const hasFailed = depStatuses.some((s) => s === 'failed');
      if (hasFailed) return true;
      // All terminal without any completed = blocked
      const allTerminal = depStatuses.every(
        (s) => s === 'completed' || s === 'failed' || s === 'skipped',
      );
      const hasCompleted = depStatuses.some((s) => s === 'completed');
      return allTerminal && !hasCompleted;
    }

    default:
      return false;
  }
}

/**
 * Substitute upstream output references in a prompt.
 *
 * Replaces `${{nodes.<node_id>.output}}` patterns with the actual
 * upstream node output.
 */
export function substituteOutputReferences(
  prompt: string,
  upstreamOutputs: Map<string, unknown>,
): string {
  return prompt.replace(
    /\$\{\{nodes\.([a-z0-9_-]+)\.output\}\}/gi,
    (match, nodeId) => {
      const output = upstreamOutputs.get(nodeId);
      if (output === undefined) return match;
      return typeof output === 'string'
        ? output
        : JSON.stringify(output, null, 2);
    },
  );
}

/**
 * Substitute parameter references in a prompt.
 *
 * Replaces `${{params.<name>}}` patterns with actual values.
 */
export function substituteParamReferences(
  prompt: string,
  params: Record<string, unknown>,
): string {
  return prompt.replace(
    /\$\{\{params\.(\w+)\}\}/g,
    (match, paramName) => {
      const value = params[paramName];
      if (value === undefined) return match;
      return String(value);
    },
  );
}
