/**
 * Run tracking types for oh-my-opennewma.
 *
 * Each OpenCode session is tracked as a "run" with a summary
 * file (run.json) and an events log (events.jsonl).
 */

export interface RunSummary {
  /** Unique session ID from OpenCode */
  sessionId: string;
  /** When the run started (ISO 8601) */
  startedAt: string;
  /** When the run ended, if finished (ISO 8601) */
  endedAt?: string;
  /** Agent used for this run */
  agent: string;
  /** Model provider/model used */
  model?: string;
  /** Exit status: success / error / interrupted */
  status: 'success' | 'error' | 'interrupted' | 'running';
  /** Total event count */
  totalEvents: number;
}

export interface RunEvent {
  /** Event timestamp (ISO 8601) */
  timestamp: string;
  /** Event type (message, tool_call, error, etc.) */
  type: string;
  /** Arbitrary event payload */
  payload: Record<string, unknown>;
}

/**
 * Create an empty run summary for a new session.
 */
export function createEmptyRunSummary(
  sessionId: string,
  agent: string,
): RunSummary {
  return {
    sessionId,
    startedAt: new Date().toISOString(),
    agent,
    status: 'running',
    totalEvents: 0,
  };
}
