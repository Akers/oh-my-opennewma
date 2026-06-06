import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { getRunTrackingDir } from '../cli/paths';
import { safeAppendRunEvent, safeWriteRunSummary } from './safe-writer';
import type { RunSummary } from './types';
import { createEmptyRunSummary } from './types';
import { RUN_JSON_FILENAME } from './writer';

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
 * Reads the existing run.json to preserve startedAt and other fields.
 */
export function endRunTracking(
  ctx: TrackingContext,
  status: RunSummary['status'],
): boolean {
  const runDir = getRunTrackingDir(ctx.projectRoot);
  const filePath = join(runDir, ctx.sessionId, RUN_JSON_FILENAME);

  let existing: RunSummary | null = null;
  try {
    if (existsSync(filePath)) {
      const raw = readFileSync(filePath, 'utf-8');
      existing = JSON.parse(raw) as RunSummary;
    }
  } catch {
    // Couldn't read existing — will create fresh
  }

  const summary: RunSummary = existing
    ? {
        ...existing,
        status,
        endedAt: new Date().toISOString(),
      }
    : {
        ...createEmptyRunSummary(ctx.sessionId, ctx.agent),
        status,
        endedAt: new Date().toISOString(),
        model: ctx.model,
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
