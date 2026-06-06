import { appendFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { getRunTrackingDir } from '../cli/paths';
import type { RunEvent, RunSummary } from './types';

const RUN_JSON_FILENAME = 'run.json';
const EVENTS_JSONL_FILENAME = 'events.jsonl';
const SESSION_ID_PATTERN = /^[A-Za-z0-9_-]+$/;

/**
 * Validate sessionId to prevent path traversal attacks.
 * @throws Error if sessionId contains disallowed characters
 */
function validateSessionId(sessionId: string): void {
  if (!SESSION_ID_PATTERN.test(sessionId)) {
    throw new Error(
      `Invalid sessionId: "${sessionId}". Only alphanumeric, dash, and underscore characters are allowed.`,
    );
  }
}

/**
 * Ensure the run tracking directory exists for a project.
 */
export function ensureRunDir(projectRoot: string): string {
  const dir = getRunTrackingDir(projectRoot);
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
  }
  return dir;
}

/**
 * Write the run summary to run.json.
 * Overwrites any existing file.
 */
export function writeRunSummary(
  projectRoot: string,
  sessionId: string,
  summary: RunSummary,
): string {
  validateSessionId(sessionId);
  const runDir = ensureRunDir(projectRoot);
  const sessionDir = join(runDir, sessionId);
  if (!existsSync(sessionDir)) {
    mkdirSync(sessionDir, { recursive: true });
  }

  const filePath = join(sessionDir, RUN_JSON_FILENAME);
  writeFileSync(filePath, `${JSON.stringify(summary, null, 2)}\n`, 'utf-8');
  return filePath;
}

/**
 * Append an event to the events.jsonl file.
 * Creates the file if it doesn't exist.
 */
export function appendRunEvent(
  projectRoot: string,
  sessionId: string,
  event: RunEvent,
): string {
  validateSessionId(sessionId);
  const runDir = ensureRunDir(projectRoot);
  const sessionDir = join(runDir, sessionId);
  if (!existsSync(sessionDir)) {
    mkdirSync(sessionDir, { recursive: true });
  }

  const filePath = join(sessionDir, EVENTS_JSONL_FILENAME);
  appendFileSync(filePath, `${JSON.stringify(event)}\n`, 'utf-8');
  return filePath;
}

export { EVENTS_JSONL_FILENAME, RUN_JSON_FILENAME };
