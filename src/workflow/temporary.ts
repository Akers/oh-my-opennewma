/**
 * Temporary workflow creation and validation.
 *
 * Handles creation of temporary workflows outside the formal
 * index and validation of temporary workflow content for safety.
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  safeParseWorkflowYaml,
  type WorkflowDefinition,
} from './schema';
import type { YamlParser } from './types';

/** Result of temporary workflow creation */
export interface TemporaryWorkflowResult {
  /** Workflow name (kebab-case) */
  workflowName: string;
  /** Absolute path to the temporary workflow file */
  tmpFile: string;
  /** Human-readable summary */
  summary: string;
  /** Suggested action after creation */
  suggestedAction: 'run_now' | 'ask_before_run';
  /** Warnings from validation */
  warnings: string[];
}

/** Unsafe content detection result */
export interface SafetyCheckResult {
  /** Whether the workflow is safe to execute */
  safe: boolean;
  /** Detected issues */
  issues: string[];
}

/**
 * Create a temporary workflow file.
 *
 * Writes the workflow definition to the tmp/ subdirectory
 * of the given workflow root. The file uses the `_tmp.yaml`
 * suffix convention.
 *
 * @param workflowRoot - Base workflow directory
 * @param workflow - The workflow definition to save
 * @param sessionId - Current session ID for tracking
 * @param userPrompt - Original user prompt that triggered creation
 * @param serializer - Function to serialize workflow to string
 */
export function createTemporaryWorkflow(
  workflowRoot: string,
  workflow: WorkflowDefinition,
  sessionId: string,
  userPrompt: string,
  serializer: (data: unknown) => string,
): TemporaryWorkflowResult {
  const warnings: string[] = [];
  const tmpDir = join(workflowRoot, 'tmp');

  if (!existsSync(tmpDir)) {
    mkdirSync(tmpDir, { recursive: true });
  }

  const tmpWorkflow: WorkflowDefinition = {
    ...workflow,
    metadata: {
      ...workflow.metadata,
      tmp: true,
      indexable: false,
      session_id: sessionId,
      created_from_prompt: userPrompt,
      created_at: new Date().toISOString(),
    },
  };

  const fileName = `${workflow.name}_tmp.yaml`;
  const filePath = join(tmpDir, fileName);

  // Handle name collision
  let finalPath = filePath;
  if (existsSync(filePath)) {
    const suffix = sessionId.slice(0, 8);
    finalPath = join(tmpDir, `${workflow.name}_tmp_${suffix}.yaml`);
  }

  const content = serializer(tmpWorkflow);
  writeFileSync(finalPath, content, 'utf-8');

  const safety = validateTemporaryWorkflow(tmpWorkflow);
  if (!safety.safe) {
    warnings.push(...safety.issues);
  }

  const hasApproval = workflow.nodes.some(
    (n) => n.type === 'approval',
  );

  return {
    workflowName: workflow.name,
    tmpFile: finalPath,
    summary: `Temporary workflow '${workflow.name}' created with ${workflow.nodes.length} nodes`,
    suggestedAction: hasApproval ? 'run_now' : 'ask_before_run',
    warnings,
  };
}

/**
 * Validate a temporary workflow for unsafe content.
 *
 * Checks for unsafe paths, unsupported node types, and
 * disallowed mutation settings.
 */
export function validateTemporaryWorkflow(
  workflow: WorkflowDefinition,
): SafetyCheckResult {
  const issues: string[] = [];

  // Check for script nodes without safety declarations
  for (const node of workflow.nodes) {
    if (node.type === 'script') {
      if (!workflow.metadata?.saved_from_tmp) {
        issues.push(
          `Script node '${node.id}' requires approval for temporary workflows`,
        );
      }
    }

    if (node.type === 'shell') {
      issues.push(
        `Shell node '${node.id}' is not permitted in temporary workflows`,
      );
    }
  }

  // Check max_nodes limit
  if (workflow.nodes.length > (workflow.max_nodes ?? 50)) {
    issues.push(
      `Workflow exceeds max_nodes limit: ${workflow.nodes.length} > ${workflow.max_nodes}`,
    );
  }

  // Check for empty or invalid names
  if (!workflow.name || !/^[a-z][a-z0-9-]*$/.test(workflow.name)) {
    issues.push(
      'Workflow name must be kebab-case starting with a letter',
    );
  }

  // Check for unknown dependency references (referential integrity)
  const nodeIds = new Set(workflow.nodes.map((n) => n.id));
  for (const node of workflow.nodes) {
    if (!node.depends_on) continue;
    for (const dep of node.depends_on) {
      if (!nodeIds.has(dep)) {
        issues.push(
          `Node '${node.id}' depends on unknown node '${dep}'`,
        );
      }
    }
  }

  // Check for duplicate node IDs
  const seenIds = new Set<string>();
  for (const node of workflow.nodes) {
    if (seenIds.has(node.id)) {
      issues.push(`Duplicate node ID: '${node.id}'`);
    }
    seenIds.add(node.id);
  }

  // Check for dependency cycles using DFS three-color marking
  const cycles = detectCycles(workflow.nodes);
  for (const cycle of cycles) {
    issues.push(`Dependency cycle detected: ${cycle.join(' → ')}`);
  }

  return {
    safe: issues.length === 0,
    issues,
  };
}

/** DFS color states for cycle detection */
const enum DfsColor {
  WHITE = 0, // Not visited
  GRAY = 1,  // Currently in recursion stack
  BLACK = 2, // Fully processed
}

/**
 * Detect cycles in workflow node dependencies using DFS three-color marking.
 *
 * Returns an array of cycles, each represented as an ordered list of node IDs.
 * - WHITE: unvisited
 * - GRAY: currently being visited (in the recursion stack)
 * - BLACK: fully processed
 * When a GRAY node is encountered during DFS, a cycle is detected.
 */
export function detectCycles(
  nodes: WorkflowDefinition['nodes'],
): string[][] {
  const adj = new Map<string, string[]>();
  const color = new Map<string, DfsColor>();

  for (const node of nodes) {
    adj.set(node.id, node.depends_on ?? []);
    color.set(node.id, DfsColor.WHITE);
  }

  const cycles: string[][] = [];

  function dfs(nodeId: string, path: string[]): boolean {
    color.set(nodeId, DfsColor.GRAY);
    path.push(nodeId);

    const deps = adj.get(nodeId) ?? [];
    for (const dep of deps) {
      const depColor = color.get(dep);

      if (depColor === DfsColor.GRAY) {
        // Found a cycle: extract the cycle portion from the path
        const cycleStart = path.indexOf(dep);
        const cycle = path.slice(cycleStart);
        cycle.push(dep); // Close the cycle
        cycles.push(cycle);
      } else if (depColor === DfsColor.WHITE) {
        dfs(dep, path);
      }
      // BLACK nodes are already fully processed, skip
    }

    path.pop();
    color.set(nodeId, DfsColor.BLACK);
    return false;
  }

  for (const node of nodes) {
    if (color.get(node.id) === DfsColor.WHITE) {
      dfs(node.id, []);
    }
  }

  return cycles;
}

/**
 * Load and validate a temporary workflow from file content.
 *
 * @param content - Raw file content
 * @param parseYaml - YAML parser function
 */
export function loadTemporaryWorkflow(
  content: string,
  parseYaml: YamlParser,
): { workflow: WorkflowDefinition; warnings: string[] } {
  const parsed = parseYaml(content);
  const result = safeParseWorkflowYaml(parsed);

  if (!result.success) {
    throw new Error(
      `Invalid temporary workflow: ${result.error.message}`,
    );
  }

  const workflow = result.data;
  const safety = validateTemporaryWorkflow(workflow);

  return { workflow, warnings: safety.issues };
}
