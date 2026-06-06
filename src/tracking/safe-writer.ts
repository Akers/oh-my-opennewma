import type { RunEvent, RunSummary } from './types';
import { appendRunEvent, writeRunSummary } from './writer';

/**
 * Safely write a run summary — catches and logs errors.
 * Returns true on success, false on failure.
 */
export function safeWriteRunSummary(
  projectRoot: string,
  sessionId: string,
  summary: RunSummary,
): boolean {
  try {
    writeRunSummary(projectRoot, sessionId, summary);
    return true;
  } catch (err) {
    console.error(
      `[oh-my-opennewma] Failed to write run summary for ${sessionId}:`,
      err instanceof Error ? err.message : String(err),
    );
    return false;
  }
}

/**
 * Safely append a run event — catches and logs errors.
 * Returns true on success, false on failure.
 */
export function safeAppendRunEvent(
  projectRoot: string,
  sessionId: string,
  event: RunEvent,
): boolean {
  try {
    appendRunEvent(projectRoot, sessionId, event);
    return true;
  } catch (err) {
    console.error(
      `[oh-my-opennewma] Failed to append event for ${sessionId}:`,
      err instanceof Error ? err.message : String(err),
    );
    return false;
  }
}
