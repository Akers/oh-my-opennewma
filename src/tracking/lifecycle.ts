import { safeAppendRunEvent, safeWriteRunSummary } from './safe-writer';
import type { RunSummary } from './types';
import { createEmptyRunSummary } from './types';

export interface TrackingContext {
  projectRoot: string;
  sessionId: string;
  agent: string;
  model?: string;
}

/**
 * Start run tracking for a new session.
 *
 * Creates the run tracking directory, writes the initial run.json,
 * and returns a context object for future event emissions.
 */
export function startRunTracking(
  projectRoot: string,
  sessionId: string,
  agent: string,
): boolean {
  const summary = createEmptyRunSummary(sessionId, agent);
  return safeWriteRunSummary(projectRoot, sessionId, summary);
}

/**
 * Mark a run as completed with a given status.
 */
export function endRunTracking(
  ctx: TrackingContext,
  status: RunSummary['status'],
): boolean {
  const summary: RunSummary = {
    sessionId: ctx.sessionId,
    startedAt: '', // Will be overwritten if read from existing
    agent: ctx.agent,
    model: ctx.model,
    status,
    endedAt: new Date().toISOString(),
    totalEvents: 0,
  };

  return safeWriteRunSummary(ctx.projectRoot, ctx.sessionId, summary);
}

/**
 * Emit a tracking event for the current run.
 */
export function trackEvent(
  ctx: TrackingContext,
  type: string,
  payload: Record<string, unknown> = {},
): boolean {
  return safeAppendRunEvent(ctx.projectRoot, ctx.sessionId, {
    timestamp: new Date().toISOString(),
    type,
    payload,
  });
}
