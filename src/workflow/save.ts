/**
 * Workflow save service for converting temporary workflows
 * to formal reusable workflows.
 *
 * Handles explicit user save intent, candidate selection,
 * workflow optimization, file write, and index update.
 */
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { safeParseWorkflowYaml, type WorkflowDefinition } from './schema';
import { safeParseWorkflowIndex, type WorkflowIndexItem } from './index-schema';
import type { YamlParser } from './types';

/** Save request from user */
export interface SaveWorkflowRequest {
  /** Workflow root directory */
  workflowRoot: string;
  /** Name of the temporary workflow to save */
  workflowName: string;
  /** Current session ID */
  sessionId: string;
  /** Optional new name for the formal workflow */
  newName?: string;
}

/** Result of saving a workflow */
export interface SaveWorkflowResult {
  /** Whether the save was successful */
  success: boolean;
  /** Path to the saved formal workflow file */
  formalFile?: string;
  /** Path to the archived temporary file */
  archivedFile?: string;
  /** Error message if failed */
  error?: string;
}

/** Temporary workflow candidate for save selection */
export interface TemporaryCandidate {
  /** Workflow name */
  name: string;
  /** Path to the temporary file */
  tmpFile: string;
  /** The workflow definition */
  workflow: WorkflowDefinition;
  /** Whether it was created in the current session */
  currentSession: boolean;
}

/**
 * List temporary workflow candidates for saving.
 *
 * Scans the tmp/ directory for temporary workflows,
 * optionally filtering by session ID.
 */
export function listTemporaryCandidates(
  workflowRoot: string,
  sessionId: string | undefined,
  parseYaml: YamlParser,
  opts?: {
    readDir?: (path: string) => string[];
    readFile?: (path: string) => string;
  },
): TemporaryCandidate[] {
  const tmpDir = join(workflowRoot, 'tmp');
  const candidates: TemporaryCandidate[] = [];

  if (!existsSync(tmpDir)) return candidates;

  const readDirectory = opts?.readDir ?? readdirSync;
  const readContent =
    opts?.readFile ?? ((p: string) => readFileSync(p, 'utf-8'));

  let entries: string[];
  try {
    entries = readDirectory(tmpDir);
  } catch {
    return candidates;
  }

  for (const entry of entries) {
    if (!entry.endsWith('_tmp.yaml') && !entry.includes('_tmp_')) {
      continue;
    }

    const filePath = join(tmpDir, entry);
    try {
      const content = readContent(filePath);
      const parsed = parseYaml(content);
      const workflowResult = safeParseWorkflowYaml(parsed);
      if (!workflowResult.success) continue;

      const workflow = workflowResult.data;
      const isCurrentSession =
        !sessionId ||
        workflow.metadata?.session_id === sessionId;

      candidates.push({
        name: workflow.name,
        tmpFile: filePath,
        workflow,
        currentSession: isCurrentSession,
      });
    } catch {
      continue;
    }
  }

  // Prioritize current session candidates
  candidates.sort((a, b) => {
    if (a.currentSession && !b.currentSession) return -1;
    if (!a.currentSession && b.currentSession) return 1;
    return 0;
  });

  return candidates;
}

/**
 * Save a temporary workflow as a formal reusable workflow.
 *
 * Writes the formal workflow file, updates the index, and
 * archives the temporary source.
 */
export function saveTemporaryWorkflow(
  request: SaveWorkflowRequest,
  workflow: WorkflowDefinition,
  serializer: (data: unknown) => string,
  parseYaml: YamlParser,
): SaveWorkflowResult {
  const formalName = request.newName ?? workflow.name;
  const tmpDir = join(request.workflowRoot, 'tmp');
  const archiveDir = join(tmpDir, 'archived');

  // Create formal workflow with cleaned metadata
  const formalWorkflow: WorkflowDefinition = {
    ...workflow,
    name: formalName,
    metadata: {
      indexable: true,
      created_by: 'user',
      saved_from_tmp: true,
      tmp: false,
      created_at: new Date().toISOString(),
    },
  };

  // Write formal workflow file (atomic: tmp + rename)
  const formalFile = join(
    request.workflowRoot,
    `${formalName}.yaml`,
  );

  try {
    const content = serializer(formalWorkflow);
    // Atomic write: write to tmp file first, then rename
    const formalTmp = `${formalFile}.tmp`;
    writeFileSync(formalTmp, content, 'utf-8');
    renameSync(formalTmp, formalFile);
  } catch (err) {
    return {
      success: false,
      error: `Failed to write formal workflow: ${err instanceof Error ? err.message : String(err)}`,
    };
  }

  // Update index.yaml atomically
  const indexPath = join(request.workflowRoot, 'index.yaml');
  try {
    updateIndexAtomically(
      indexPath,
      formalName,
      `${formalName}.yaml`,
      formalWorkflow,
      parseYaml,
    );
  } catch (err) {
    return {
      success: false,
      formalFile,
      error: `Failed to update index: ${err instanceof Error ? err.message : String(err)}`,
    };
  }

  // Archive the temporary file
  let archivedFile: string | undefined;
  const tmpFile = join(
    tmpDir,
    `${workflow.name}_tmp.yaml`,
  );
  if (existsSync(tmpFile)) {
    if (!existsSync(archiveDir)) {
      mkdirSync(archiveDir, { recursive: true });
    }
    const archivePath = join(
      archiveDir,
      `${workflow.name}_tmp.yaml`,
    );
    try {
      renameSync(tmpFile, archivePath);
      archivedFile = archivePath;
    } catch {
      // Archive failure is not critical
    }
  }

  return {
    success: true,
    formalFile,
    archivedFile,
  };
}

/**
 * Update index.yaml atomically with a new workflow entry.
 *
 * Writes to a temporary file first, then renames to ensure
 * atomic updates.
 */
function updateIndexAtomically(
  indexPath: string,
  name: string,
  file: string,
  workflow: WorkflowDefinition,
  parseYaml: YamlParser,
): void {
  let indexData: {
    version: number;
    updated_at?: string;
    workflows: WorkflowIndexItem[];
  } = {
    version: 1,
    updated_at: new Date().toISOString(),
    workflows: [],
  };

  if (existsSync(indexPath)) {
    try {
      const content = readFileSync(indexPath, 'utf-8');
      const parsed = parseYaml(content);
      const result = safeParseWorkflowIndex(parsed);
      if (result.success) {
        indexData = result.data;
      }
    } catch {
      // Use fresh index
    }
  }

  // Create index item from workflow
  const indexItem: WorkflowIndexItem = {
    name,
    file,
    description: workflow.description ?? '',
    tags: workflow.metadata?.created_from_prompt
      ? extractTagsFromPrompt(workflow.metadata.created_from_prompt)
      : [],
    triggers: {
      slash_commands: [`/${name}Workflow`],
      phrases: [],
    },
    when_to_use: [],
    when_not_to_use: [],
    inputs: {
      required: Object.entries(workflow.params)
        .filter(([, p]) => p.required)
        .map(([k]) => k),
      optional: Object.entries(workflow.params)
        .filter(([, p]) => !p.required)
        .map(([k]) => k),
    },
    agent_preferences: extractAgentPreferences(workflow),
    safety: {
      requires_approval: workflow.nodes.some(
        (n) => n.type === 'script',
      ),
      mutates_workspace: workflow.nodes.some(
        (n) => n.type === 'agent' && n.agent !== undefined,
      ),
    },
    enabled: true,
  };

  // Remove existing entry with same name
  indexData.workflows = indexData.workflows.filter(
    (w) => w.name !== name,
  );

  // Add new entry
  indexData.workflows.push(indexItem);
  indexData.updated_at = new Date().toISOString();

  // Atomic write: write to tmp file then rename
  const tmpPath = `${indexPath}.tmp`;
  writeFileSync(
    tmpPath,
    formatIndexAsYaml(indexData),
    'utf-8',
  );
  renameSync(tmpPath, indexPath);
}

/**
 * Format a WorkflowIndex as a YAML string.
 *
 * Simple manual formatter for the flat index structure.
 * Avoids introducing a YAML serialization dependency.
 */
export function formatIndexAsYaml(indexData: {
  version: number;
  updated_at?: string;
  workflows: WorkflowIndexItem[];
}): string {
  const lines: string[] = [];
  lines.push(`version: ${indexData.version}`);
  if (indexData.updated_at) {
    lines.push(`updated_at: "${indexData.updated_at}"`);
  }
  lines.push('workflows:');

  for (const wf of indexData.workflows) {
    lines.push(`  - name: "${wf.name}"`);
    lines.push(`    file: "${wf.file}"`);
    lines.push(`    description: "${escapeYamlString(wf.description ?? '')}"`);
    lines.push(`    tags:`);
    for (const tag of wf.tags) {
      lines.push(`      - "${escapeYamlString(tag)}"`);
    }
    lines.push(`    triggers:`);
    lines.push(`      slash_commands:`);
    for (const cmd of wf.triggers.slash_commands) {
      lines.push(`        - "${escapeYamlString(cmd)}"`);
    }
    lines.push(`      phrases:`);
    for (const phrase of wf.triggers.phrases) {
      lines.push(`        - "${escapeYamlString(phrase)}"`);
    }
    lines.push(`    when_to_use:`);
    for (const item of wf.when_to_use) {
      lines.push(`      - "${escapeYamlString(item)}"`);
    }
    lines.push(`    when_not_to_use:`);
    for (const item of wf.when_not_to_use) {
      lines.push(`      - "${escapeYamlString(item)}"`);
    }
    lines.push(`    inputs:`);
    lines.push(`      required:`);
    for (const r of wf.inputs.required) {
      lines.push(`        - "${escapeYamlString(r)}"`);
    }
    lines.push(`      optional:`);
    for (const o of wf.inputs.optional) {
      lines.push(`        - "${escapeYamlString(o)}"`);
    }
    lines.push(`    agent_preferences:`);
    for (const a of wf.agent_preferences) {
      lines.push(`      - "${escapeYamlString(a)}"`);
    }
    lines.push(`    safety:`);
    lines.push(`      requires_approval: ${wf.safety.requires_approval}`);
    lines.push(`      mutates_workspace: ${wf.safety.mutates_workspace}`);
    lines.push(`    enabled: ${wf.enabled}`);
  }

  return lines.join('\n') + '\n';
}

/**
 * Escape a string for safe YAML double-quoted scalar.
 */
function escapeYamlString(s: string): string {
  return s
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\n/g, '\\n');
}

/**
 * Extract tags from a prompt string.
 */
function extractTagsFromPrompt(prompt: string): string[] {
  const words = prompt
    .toLowerCase()
    .split(/[\s,.!?;:'"()\[\]{}\/\\]+/)
    .filter((w) => w.length > 3);
  return [...new Set(words)].slice(0, 5);
}

/**
 * Extract agent preferences from workflow nodes.
 */
function extractAgentPreferences(
  workflow: WorkflowDefinition,
): string[] {
  const agents = new Set<string>();
  for (const node of workflow.nodes) {
    if (node.type === 'agent' && node.agent) {
      agents.add(node.agent);
    }
  }
  return [...agents];
}
