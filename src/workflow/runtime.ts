/**
 * Workflow runtime - top-level orchestrator for workflow execution.
 *
 * Integrates DAG execution, node dispatch, agent adapters,
 * event emission, and safety checks into a complete workflow
 * runtime engine.
 */
import type {
  NodeExecutor,
  NodeResult,
  DagRunState,
  NodeExecutionContext,
} from './dag';
import {
  calculateReadyNodes,
  createDagRunState,
  hasCriticalFailure,
  isDagComplete,
  markNodeCompleted,
  markNodeRunning,
  resolveConcurrency,
} from './dag';
import type { WorkflowDefinition, WorkflowNode } from './schema';
import type { TriggerRule } from './schema';
import type {
  WorkflowNodeStatus,
  WorkflowRunStatus,
} from './types';
import type { TrackingContext } from '../tracking/lifecycle';
import {
  emitWorkflowStarted,
  emitWorkflowCompleted,
  emitWorkflowFailed,
  emitNodeStarted,
  emitNodeCompleted,
  emitNodeFailed,
  emitApprovalRequested,
} from './events';
import type { AgentProviderRegistry } from './agent-adapter';
import { composeAgentPrompt } from './prompt-composer';
import type { CommandLoader } from './prompt-composer';

/** Default workflow timeout: 5 minutes */
const DEFAULT_WORKFLOW_TIMEOUT_MS = 300_000;

/** Configuration for the workflow runtime */
export interface WorkflowRuntimeConfig {
  /** Agent provider registry */
  agentRegistry: AgentProviderRegistry;
  /** Command loader for agent nodes */
  commandLoader: CommandLoader;
  /** Tracking context for event emission */
  trackingContext?: TrackingContext;
  /** Maximum concurrent nodes (overrides workflow setting) */
  maxConcurrency?: number;
  /** Whether to fail fast on capability issues */
  strictCapabilities?: boolean;
}

/** Result of a workflow run */
export interface WorkflowRunResult {
  /** Run ID */
  runId: string;
  /** Workflow name */
  workflowName: string;
  /** Final status */
  status: WorkflowRunStatus;
  /** Node results keyed by node ID */
  nodeResults: Map<string, NodeResult>;
  /** Total execution duration in ms */
  durationMs: number;
  /** Error message if failed */
  error?: string;
}

/** Approval callback for approval nodes */
export type ApprovalCallback = (
  nodeId: string,
  prompt: string | undefined,
) => Promise<ApprovalDecision>;

/** Approval decision */
export interface ApprovalDecision {
  action: 'approve' | 'reject' | 'modify';
  modifiedPrompt?: string;
  reason?: string;
}

/**
 * Create node executors for each node type.
 */
function createNodeExecutors(
  config: WorkflowRuntimeConfig,
  approvalCb: ApprovalCallback | undefined,
): Record<string, NodeExecutor> {
  return {
    agent: createAgentNodeExecutor(config),
    approval: createApprovalNodeExecutor(approvalCb),
    script: createScriptNodeExecutor(config),
  };
}

/**
 * Create an agent node executor.
 */
function createAgentNodeExecutor(
  config: WorkflowRuntimeConfig,
): NodeExecutor {
  return async (
    node: WorkflowNode,
    context: NodeExecutionContext,
  ): Promise<NodeResult> => {
    const startTime = Date.now();

    if (node.type !== 'agent' || !node.agent) {
      return {
        nodeId: node.id,
        status: 'failed',
        error: `Node '${node.id}' is not a valid agent node`,
        durationMs: Date.now() - startTime,
        attempts: 1,
      };
    }

    try {
      // Resolve agent
      const resolved = await config.agentRegistry.resolveAgent(
        node.agent,
      );

      if (!resolved) {
        if (config.strictCapabilities) {
          return {
            nodeId: node.id,
            status: 'failed',
            error: `Agent '${node.agent}' not found (strict mode)`,
            durationMs: Date.now() - startTime,
            attempts: 1,
          };
        }
        // Fallback: use agent name directly
      }

      // Compose prompt
      const composed = composeAgentPrompt(
        context.workflow,
        node,
        context.upstreamOutputs,
        context.params,
        config.commandLoader,
      );

      // Get provider and send
      const provider = config.agentRegistry.get(
        resolved?.providerId ?? 'opencode',
      );

      let result: { success: boolean; output: string; error?: string };
      if (provider && resolved) {
        result = await provider.send({
          agent: resolved,
          prompt: composed.full,
          allowedTools: node.allowed_tools,
          deniedTools: node.denied_tools,
          outputSchema: node.output_schema,
        });
      } else {
        // No provider available
        result = {
          success: false,
          output: '',
          error: `No provider available for agent '${node.agent}'`,
        };
      }

      return {
        nodeId: node.id,
        status: result.success ? 'completed' : 'failed',
        output: result.output,
        error: result.error,
        durationMs: Date.now() - startTime,
        attempts: 1,
      };
    } catch (err) {
      return {
        nodeId: node.id,
        status: 'failed',
        error: err instanceof Error ? err.message : String(err),
        durationMs: Date.now() - startTime,
        attempts: 1,
      };
    }
  };
}

/**
 * Create an approval node executor.
 */
function createApprovalNodeExecutor(
  approvalCb?: ApprovalCallback,
): NodeExecutor {
  return async (
    node: WorkflowNode,
    _context: NodeExecutionContext,
  ): Promise<NodeResult> => {
    const startTime = Date.now();

    if (!approvalCb) {
      // Auto-approve if no callback provided
      return {
        nodeId: node.id,
        status: 'completed',
        output: 'auto-approved',
        durationMs: Date.now() - startTime,
        attempts: 1,
      };
    }

    try {
      const decision = await approvalCb(node.id, node.prompt);

      if (decision.action === 'reject') {
        return {
          nodeId: node.id,
          status: 'failed',
          error: decision.reason ?? 'rejected by user',
          durationMs: Date.now() - startTime,
          attempts: 1,
        };
      }

      return {
        nodeId: node.id,
        status: 'completed',
        output:
          decision.modifiedPrompt ?? node.prompt ?? 'approved',
        durationMs: Date.now() - startTime,
        attempts: 1,
      };
    } catch (err) {
      return {
        nodeId: node.id,
        status: 'failed',
        error: err instanceof Error ? err.message : String(err),
        durationMs: Date.now() - startTime,
        attempts: 1,
      };
    }
  };
}

/**
 * Create a script node executor.
 *
 * MVP: scripts are disabled by default for safety.
 * Full implementation would use sandboxed execution.
 */
function createScriptNodeExecutor(
  _config: WorkflowRuntimeConfig,
): NodeExecutor {
  return async (
    node: WorkflowNode,
    _context: NodeExecutionContext,
  ): Promise<NodeResult> => {
    const startTime = Date.now();

    // MVP: scripts are not executed, return placeholder
    return {
      nodeId: node.id,
      status: 'failed',
      error:
        'Script execution is not enabled in MVP. Add yaml package and sandbox support.',
      durationMs: Date.now() - startTime,
      attempts: 1,
    };
  };
}

/**
 * Get retry configuration for a node.
 * Approval nodes don't have retry support.
 */
function getNodeRetryConfig(node: WorkflowNode): {
  maxAttempts: number;
  delayMs: number;
} {
  if (node.type === 'approval') {
    return { maxAttempts: 1, delayMs: 0 };
  }
  return {
    maxAttempts: node.retry?.max_attempts ?? 1,
    delayMs: node.retry?.delay_ms ?? 3000,
  };
}

/**
 * Calculate exponential backoff delay with jitter.
 *
 * Formula: baseDelay × 2^attempt × (0.5 + Math.random())
 * This spreads retry attempts to avoid thundering herd.
 */
function calculateBackoffDelay(
  baseDelayMs: number,
  attempt: number,
): number {
  const exponential = baseDelayMs * Math.pow(2, attempt);
  const jitter = 0.5 + Math.random();
  return Math.floor(exponential * jitter);
}

/**
 * Execute a single node with retry support.
 *
 * Uses exponential backoff with jitter between retries.
 * Supports per-node timeout via node.timeout_ms or a
 * workflow-level default timeout.
 */
async function executeNodeWithRetry(
  node: WorkflowNode,
  nodeContext: NodeExecutionContext,
  executor: NodeExecutor,
  retryConfig: { maxAttempts: number; delayMs: number },
  defaultTimeoutMs?: number,
): Promise<NodeResult> {
  let lastResult: NodeResult | undefined;
  const timeoutMs = 'timeout_ms' in node
      ? (node as { timeout_ms?: number }).timeout_ms
      : undefined;
    const effectiveTimeout = timeoutMs ?? defaultTimeoutMs;

  for (let attempt = 0; attempt < retryConfig.maxAttempts; attempt++) {
    // Execute with optional timeout
    const startTime = Date.now();
    let result: NodeResult;

    if (effectiveTimeout && effectiveTimeout > 0) {
      result = await executeWithTimeout(
        executor(node, nodeContext),
        effectiveTimeout,
        node.id,
      );
    } else {
      result = await executor(node, nodeContext);
    }

    lastResult = {
      ...result,
      attempts: attempt + 1,
    };

    if (result.status === 'completed') break;

    // Wait before retry (with exponential backoff + jitter)
    if (attempt < retryConfig.maxAttempts - 1) {
      const delay = calculateBackoffDelay(retryConfig.delayMs, attempt);
      await new Promise((r) => setTimeout(r, delay));
    }
  }

  return lastResult!;
}

/**
 * Execute a promise with a timeout.
 *
 * If the promise doesn't resolve within timeoutMs, returns
 * a failed NodeResult instead of hanging.
 */
async function executeWithTimeout(
  promise: Promise<NodeResult>,
  timeoutMs: number,
  nodeId: string,
): Promise<NodeResult> {
  const startTime = Date.now();

  return new Promise<NodeResult>((resolve) => {
    const timer = setTimeout(() => {
      resolve({
        nodeId,
        status: 'failed',
        error: `Node execution timed out after ${timeoutMs}ms`,
        durationMs: Date.now() - startTime,
        attempts: 1,
      });
    }, timeoutMs);

    promise.then(
      (result) => {
        clearTimeout(timer);
        resolve(result);
      },
      (err) => {
        clearTimeout(timer);
        resolve({
          nodeId,
          status: 'failed',
          error: err instanceof Error ? err.message : String(err),
          durationMs: Date.now() - startTime,
          attempts: 1,
        });
      },
    );
  });
}

/**
 * Execute a workflow run.
 *
 * Orchestrates the complete lifecycle: creates DAG state,
 * dispatches ready nodes in parallel (up to max_concurrency),
 * tracks progress, emits events, and returns the final result.
 *
 * Uses a batch concurrency model: each round starts all ready
 * nodes (up to available slots) in parallel, waits for them
 * to settle, then recalculates ready nodes.
 *
 * @param runId - Unique run identifier
 * @param workflow - The workflow definition to execute
 * @param config - Runtime configuration
 * @param params - Workflow parameters
 * @param approvalCb - Optional approval callback
 */
export async function executeWorkflow(
  runId: string,
  workflow: WorkflowDefinition,
  config: WorkflowRuntimeConfig,
  params: Record<string, unknown> = {},
  approvalCb?: ApprovalCallback,
): Promise<WorkflowRunResult> {
  const startTime = Date.now();
  const ctx = config.trackingContext;

  // Initialize DAG state
  const state: DagRunState = createDagRunState(workflow);
  const maxConcurrency =
    config.maxConcurrency ?? workflow.max_concurrency;

  // Create node executors
  const executors = createNodeExecutors(config, approvalCb);

  // Global timeout: AbortController + setTimeout
  const timeoutMs =
    workflow.timeout_ms ?? DEFAULT_WORKFLOW_TIMEOUT_MS;
  const abortController = new AbortController();
  const timeoutHandle = setTimeout(
    () => abortController.abort(),
    timeoutMs,
  );

  // Emit workflow started
  if (ctx) {
    emitWorkflowStarted(ctx, runId, workflow.name, '');
  }

  let aborted = false;

  try {
    // Execute until complete or failed
    let iterations = 0;
    const maxIterations = workflow.nodes.length * 3; // safety limit

    while (!isDagComplete(state) && iterations < maxIterations) {
      iterations++;

      // Check global timeout
      if (abortController.signal.aborted) {
        aborted = true;
        state.workflowStatus = 'failed';
        break;
      }

      // Find ready nodes
      const readyNodes = calculateReadyNodes(workflow, state);
      if (readyNodes.length === 0) {
        // No nodes ready - check if stuck
        if (state.runningNodes.size === 0) {
          if (hasCriticalFailure(workflow, state)) {
            state.workflowStatus = 'failed';
          }
          break;
        }
        break;
      }

      // Apply concurrency limit
      const availableSlots = maxConcurrency - state.runningNodes.size;
      const executable = resolveConcurrency(
        readyNodes,
        Math.max(availableSlots, 0),
        state.nodeResults,
      );

      if (executable.length === 0) {
        break;
      }

      // Execute all executable nodes IN PARALLEL
      const nodePromises = executable.map(async (node) => {
        markNodeRunning(state, node.id);

        if (ctx) {
          emitNodeStarted(
            ctx,
            runId,
            workflow.name,
            node.id,
            node.type,
          );
        }

        const executor = executors[node.type];
        if (!executor) {
          return {
            nodeId: node.id,
            status: 'failed' as const,
            error: `Unsupported node type: ${node.type}`,
            durationMs: 0,
            attempts: 1,
          };
        }

        const upstreamOutputs = new Map<string, unknown>();
        for (const depId of node.depends_on) {
          const depResult = state.nodeResults.get(depId);
          if (depResult?.output !== undefined) {
            upstreamOutputs.set(depId, depResult.output);
          }
        }

        const nodeContext: NodeExecutionContext = {
          workflow,
          upstreamOutputs,
          params,
        };

        const retryConfig = getNodeRetryConfig(node);
        return executeNodeWithRetry(
          node, nodeContext, executor, retryConfig,
          workflow.timeout_ms,
        );
      });

      // Wait for ALL nodes in this batch to complete
      const settled = await Promise.allSettled(nodePromises);

      // Process results
      for (const outcome of settled) {
        const result =
          outcome.status === 'fulfilled' ? outcome.value : undefined;
        if (!result) {
          continue;
        }

        markNodeCompleted(state, result);

        if (ctx) {
          if (result.status === 'completed') {
            emitNodeCompleted(
              ctx,
              runId,
              workflow.name,
              result.nodeId,
              result.durationMs,
              typeof result.output === 'string'
                ? result.output.slice(0, 200)
                : undefined,
            );
          } else {
            emitNodeFailed(
              ctx,
              runId,
              workflow.name,
              result.nodeId,
              result.error ?? 'unknown error',
              result.durationMs,
            );
          }
        }
      }
    }
  } finally {
    // Clean up timeout to prevent leaks
    clearTimeout(timeoutHandle);
  }

  // Determine final status
  let finalStatus: WorkflowRunStatus;
  let errorMessage: string | undefined;

  if (aborted) {
    finalStatus = 'failed';
    state.workflowStatus = 'failed';
    errorMessage = `Workflow timed out after ${timeoutMs}ms`;
  } else {
    const allCompleted = [...state.nodeStatuses.values()].every(
      (s) => s === 'completed' || s === 'skipped',
    );

    if (allCompleted) {
      finalStatus = 'completed';
      state.workflowStatus = 'completed';
    } else if (state.workflowStatus === 'failed') {
      finalStatus = 'failed';
    } else {
      finalStatus = 'failed';
      state.workflowStatus = 'failed';
    }
  }

  // Emit final event
  if (ctx) {
    if (finalStatus === 'completed') {
      emitWorkflowCompleted(
        ctx,
        runId,
        workflow.name,
        Date.now() - startTime,
      );
    } else {
      emitWorkflowFailed(
        ctx,
        runId,
        workflow.name,
        errorMessage ?? 'Workflow did not complete successfully',
      );
    }
  }

  return {
    runId,
    workflowName: workflow.name,
    status: finalStatus,
    nodeResults: state.nodeResults,
    durationMs: Date.now() - startTime,
    error: finalStatus !== 'completed'
      ? (errorMessage ?? 'Workflow failed')
      : undefined,
  };
}
