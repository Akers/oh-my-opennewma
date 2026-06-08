import { describe, test, expect, beforeEach } from 'bun:test';
import {
  saveTemporaryWorkflow,
  listTemporaryCandidates,
} from '../../src/workflow/save';
import type { WorkflowDefinition } from '../../src/workflow/schema';
import { mkdirSync, rmSync, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

let tmpRoot: string;

beforeEach(() => {
  tmpRoot = join('/tmp', `save-test-${Date.now()}-${Math.random().toString(36).slice(2)}`);
  mkdirSync(join(tmpRoot, 'tmp'), { recursive: true });
  try { rmSync(tmpRoot, { recursive: true }); } catch {}
  mkdirSync(join(tmpRoot, 'tmp'), { recursive: true });
});

function makeWorkflow(overrides: Partial<WorkflowDefinition> = {}): WorkflowDefinition {
  return {
    version: 1,
    name: 'save-test',
    nodes: [
      {
        id: 'n1',
        type: 'agent',
        agent: 'coder',
        depends_on: [],
        trigger_rule: 'all_success',
        context: 'fresh',
        always_run: false,
      },
    ],
    max_concurrency: 4,
    max_nodes: 50,
    timeout_ms: 1800000,
    metadata: {
      indexable: true,
      created_by: 'user',
      saved_from_tmp: false,
      tmp: true,
      session_id: 'test-session',
    },
    params: {},
    ...overrides,
  };
}

const parseYaml = (s: string) => JSON.parse(s);
const serialize = (d: unknown) => JSON.stringify(d, null, 2);

describe('Save Atomicity', () => {
  test('formal file is written atomically', () => {
    const wf = makeWorkflow();

    // First create a temp file
    const tmpFile = join(tmpRoot, 'tmp', 'save-test_tmp.yaml');
    const { writeFileSync: wfs } = require('node:fs');
    wfs(tmpFile, serialize(wf), 'utf-8');

    const result = saveTemporaryWorkflow(
      {
        workflowRoot: tmpRoot,
        workflowName: 'save-test',
        sessionId: 'test-session',
      },
      wf,
      serialize,
      parseYaml,
    );

    expect(result.success).toBe(true);
    expect(result.formalFile).toBeTruthy();

    // Verify the formal file exists and is valid
    const formalPath = join(tmpRoot, 'save-test.yaml');
    expect(existsSync(formalPath)).toBe(true);

    const content = readFileSync(formalPath, 'utf-8');
    const parsed = JSON.parse(content);
    expect(parsed.name).toBe('save-test');

    // Verify no .tmp residue
    expect(existsSync(`${formalPath}.tmp`)).toBe(false);
  });

  test('index file is written atomically', () => {
    const wf = makeWorkflow();

    const tmpFile = join(tmpRoot, 'tmp', 'save-test_tmp.yaml');
    const { writeFileSync: wfs } = require('node:fs');
    wfs(tmpFile, serialize(wf), 'utf-8');

    const result = saveTemporaryWorkflow(
      {
        workflowRoot: tmpRoot,
        workflowName: 'save-test',
        sessionId: 'test-session',
      },
      wf,
      serialize,
      parseYaml,
    );

    expect(result.success).toBe(true);

    // Verify index.yaml exists and no .tmp residue
    const indexPath = join(tmpRoot, 'index.yaml');
    expect(existsSync(indexPath)).toBe(true);
    expect(existsSync(`${indexPath}.tmp`)).toBe(false);
  });

  test('save with rename preserves data integrity', () => {
    const wf = makeWorkflow();

    const tmpFile = join(tmpRoot, 'tmp', 'save-test_tmp.yaml');
    const { writeFileSync: wfs } = require('node:fs');
    wfs(tmpFile, serialize(wf), 'utf-8');

    const result = saveTemporaryWorkflow(
      {
        workflowRoot: tmpRoot,
        workflowName: 'save-test',
        sessionId: 'test-session',
      },
      wf,
      serialize,
      parseYaml,
    );

    expect(result.success).toBe(true);

    // Read back and verify
    const formalPath = join(tmpRoot, 'save-test.yaml');
    const content = readFileSync(formalPath, 'utf-8');
    const parsed = JSON.parse(content);

    expect(parsed.metadata.tmp).toBe(false);
    expect(parsed.metadata.indexable).toBe(true);
    expect(parsed.metadata.saved_from_tmp).toBe(true);
  });

  test('listTemporaryCandidates finds tmp files', () => {
    const wf = makeWorkflow();
    const tmpFile = join(tmpRoot, 'tmp', 'save-test_tmp.yaml');
    const { writeFileSync: wfs } = require('node:fs');
    wfs(tmpFile, serialize(wf), 'utf-8');

    const candidates = listTemporaryCandidates(
      tmpRoot,
      'test-session',
      parseYaml,
    );

    expect(candidates).toHaveLength(1);
    expect(candidates[0].name).toBe('save-test');
    expect(candidates[0].currentSession).toBe(true);
  });
});
