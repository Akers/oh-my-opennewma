/**
 * Layered workflow discovery.
 *
 * Discovers workflow definitions from bundled, user-level, and
 * project-level roots with predictable override priority:
 * project-level > user-level > bundled.
 */
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { safeParseWorkflowIndex } from './index-schema';
import type { WorkflowIndexItem } from './index-schema';
import type {
  FileReader,
  WorkflowRootKind,
  YamlParser,
} from './types';

/** A workflow discovery root */
export interface WorkflowRoot {
  /** Discovery priority kind */
  kind: WorkflowRootKind;
  /** Absolute path to the workflow directory */
  path: string;
}

/** A resolved workflow entry from discovery */
export interface DiscoveredWorkflow {
  /** Workflow file path relative to root */
  file: string;
  /** The root where this workflow was discovered */
  root: WorkflowRoot;
  /** The parsed index item */
  item: WorkflowIndexItem;
}

/** Options for resolving workflow roots */
export interface ResolveRootsOptions {
  /** Project root directory */
  projectRoot: string;
  /** Custom user-level root (overrides default ~/.oh-my-agent/workflows) */
  userRoot?: string;
  /** Custom bundled root (overrides plugin default) */
  bundledRoot?: string;
}

const DEFAULT_USER_WORKFLOW_DIR = '.oh-my-agent/workflows';
const INDEX_FILE = 'index.yaml';

/**
 * Resolve workflow discovery roots in priority order.
 *
 * Returns roots from lowest to highest priority:
 * bundled → user → project.
 */
export function resolveWorkflowRoots(
  options: ResolveRootsOptions,
): WorkflowRoot[] {
  const roots: WorkflowRoot[] = [];

  if (options.bundledRoot) {
    roots.push({ kind: 'bundled', path: options.bundledRoot });
  }

  const userPath =
    options.userRoot ?? join(homedir(), DEFAULT_USER_WORKFLOW_DIR);
  if (existsSync(userPath)) {
    roots.push({ kind: 'user', path: userPath });
  }

  const projectPath = join(
    options.projectRoot,
    DEFAULT_USER_WORKFLOW_DIR,
  );
  if (
    existsSync(projectPath) &&
    !roots.some((r) => r.path === projectPath)
  ) {
    roots.push({ kind: 'project', path: projectPath });
  }

  return roots;
}

/**
 * Discover workflows from multiple roots with override priority.
 *
 * Project-level workflows override user-level, which override
 * bundled. Missing index.yaml at a root produces a warning but
 * does not fail. Disabled workflows are excluded.
 *
 * @param roots - Discovery roots in priority order
 * @param parseYaml - Injectable YAML parser
 * @param readFile - Injectable file reader (defaults to sync read)
 * @returns Map of workflow name to discovered entry
 */
export function discoverWorkflows(
  roots: WorkflowRoot[],
  parseYaml: YamlParser,
  readFile: FileReader = defaultReadFile,
): Map<string, DiscoveredWorkflow> {
  const result = new Map<string, DiscoveredWorkflow>();

  for (const root of roots) {
    const indexPath = join(root.path, INDEX_FILE);

    if (!existsSync(indexPath)) {
      console.warn(
        `[oh-my-opennewma] No ${INDEX_FILE} found in ${root.kind} root: ${root.path}`,
      );
      continue;
    }

    try {
      const content = readFile(indexPath);
      const parsed = parseYaml(content);
      const indexResult = safeParseWorkflowIndex(parsed);

      if (!indexResult.success) {
        console.warn(
          `[oh-my-opennewma] Invalid ${INDEX_FILE} in ${root.kind} root: ${root.path}`,
          indexResult.error.message,
        );
        continue;
      }

      for (const item of indexResult.data.workflows) {
        if (!item.enabled) {
          continue;
        }

        result.set(item.name, {
          file: item.file,
          root,
          item,
        });
      }
    } catch (err) {
      console.warn(
        `[oh-my-opennewma] Failed to read ${INDEX_FILE} from ${root.kind} root: ${root.path}`,
        err instanceof Error ? err.message : String(err),
      );
    }
  }

  return result;
}

/** Default file reader using Node sync read */
function defaultReadFile(path: string): string {
  return readFileSync(path, 'utf-8');
}
