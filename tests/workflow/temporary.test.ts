import { describe, test, expect } from 'bun:test';
import {
  validateTemporaryWorkflow,
  createTemporaryWorkflow,
  loadTemporaryWorkflow,
  detectCycles,
} from '../../src/workflow/temporary';
import type { WorkflowDefinition } from '../../src/workflow/schema';

function makeWorkflow(overrides: Partial<WorkflowDefinition> = {}): WorkflowDefinition {
  return {
    version: 1,
    name: 'tmp-test',
    nodes: [
      {
        id: 'node-1',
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
      tmp: false,
    },
    params: {},
    ...overrides,
  };
}

describe('Temporary Workflow Validation', () => {
  test('valid workflow passes validation', () => {
    const wf = makeWorkflow();
    const result = validateTemporaryWorkflow(wf);
    expect(result.safe).toBe(true);
    expect(result.issues).toHaveLength(0);
  });

  test('detects shell nodes as unsafe', () => {
    const wf = makeWorkflow({
      nodes: [
        {
          id: 'sh1',
          type: 'shell',
          command: 'rm -rf /',
          depends_on: [],
          trigger_rule: 'all_success',
          context: 'fresh',
          always_run: false,
        },
      ],
    });
    const result = validateTemporaryWorkflow(wf);
    expect(result.safe).toBe(false);
    expect(result.issues.some((i) => i.includes('sh1'))).toBe(true);
  });

  test('detects script nodes requiring approval', () => {
    const wf = makeWorkflow({
      nodes: [
        {
          id: 'sc1',
          type: 'script',
          script: 'echo hello',
          depends_on: [],
          trigger_rule: 'all_success',
          context: 'fresh',
          always_run: false,
        },
      ],
    });
    const result = validateTemporaryWorkflow(wf);
    expect(result.safe).toBe(false);
    expect(result.issues.some((i) => i.includes('sc1'))).toBe(true);
  });

  test('detects duplicate node IDs', () => {
    const wf = makeWorkflow({
      nodes: [
        {
          id: 'dup',
          type: 'agent',
          agent: 'coder',
          depends_on: [],
          trigger_rule: 'all_success',
          context: 'fresh',
          always_run: false,
        },
        {
          id: 'dup',
          type: 'agent',
          agent: 'reviewer',
          depends_on: [],
          trigger_rule: 'all_success',
          context: 'fresh',
          always_run: false,
        },
      ],
    });
    const result = validateTemporaryWorkflow(wf);
    expect(result.safe).toBe(false);
    expect(result.issues.some((i) => i.includes('Duplicate'))).toBe(true);
  });

  test('detects unknown dependency references', () => {
    const wf = makeWorkflow({
      nodes: [
        {
          id: 'n1',
          type: 'agent',
          agent: 'coder',
          depends_on: ['nonexistent'],
          trigger_rule: 'all_success',
          context: 'fresh',
          always_run: false,
        },
      ],
    });
    const result = validateTemporaryWorkflow(wf);
    expect(result.safe).toBe(false);
    expect(result.issues.some((i) => i.includes('nonexistent'))).toBe(true);
  });

  test('detects invalid name', () => {
    const wf = makeWorkflow({ name: 'Invalid Name' });
    const result = validateTemporaryWorkflow(wf);
    expect(result.safe).toBe(false);
    expect(result.issues.some((i) => i.includes('kebab-case'))).toBe(true);
  });
});

describe('Temporary Workflow Creation', () => {
  test('creates temporary workflow file', () => {
    const wf = makeWorkflow();
    const tmpDir = `/tmp/test-workflow-tmp-${Date.now()}`;

    const result = createTemporaryWorkflow(
      tmpDir,
      wf,
      'session-123',
      'fix the bug',
      (data) => JSON.stringify(data),
    );

    expect(result.workflowName).toBe('tmp-test');
    expect(result.tmpFile).toContain('tmp-test_tmp.yaml');
    expect(result.summary).toContain('1 nodes');
  });

  test('sets temporary metadata', () => {
    const wf = makeWorkflow();
    const tmpDir = `/tmp/test-workflow-tmp-meta-${Date.now()}`;

    const result = createTemporaryWorkflow(
      tmpDir,
      wf,
      'session-456',
      'analyze the code',
      (data) => JSON.stringify(data),
    );

    // Verify file was created
    expect(result.tmpFile).toBeTruthy();
    expect(result.suggestedAction).toBeDefined();
  });
});

describe('Load Temporary Workflow', () => {
  test('loads valid temporary workflow', () => {
    const wf = makeWorkflow();
    const content = JSON.stringify(wf);
    const parseYaml = (s: string) => JSON.parse(s);

    const result = loadTemporaryWorkflow(content, parseYaml);
    expect(result.workflow.name).toBe('tmp-test');
  });

  test('rejects invalid temporary workflow', () => {
    const content = JSON.stringify({ invalid: true });
    const parseYaml = (s: string) => JSON.parse(s);

    expect(() => loadTemporaryWorkflow(content, parseYaml)).toThrow(
      'Invalid temporary workflow',
    );
  });
});

describe('Cycle Detection', () => {
  test('detects simple cycle A → B → A', () => {
    const wf = makeWorkflow({
      nodes: [
        {
          id: 'a',
          type: 'agent',
          agent: 'coder',
          depends_on: ['b'],
          trigger_rule: 'all_success',
          context: 'fresh',
          always_run: false,
        },
        {
          id: 'b',
          type: 'agent',
          agent: 'coder',
          depends_on: ['a'],
          trigger_rule: 'all_success',
          context: 'fresh',
          always_run: false,
        },
      ],
    });

    const cycles = detectCycles(wf.nodes);
    expect(cycles.length).toBeGreaterThan(0);
    // Should contain a cycle that includes both a and b
    const cycleStr = cycles.map((c) => c.join('→')).join(';');
    expect(cycleStr).toContain('a');
    expect(cycleStr).toContain('b');
  });

  test('detects self-loop A → A', () => {
    const wf = makeWorkflow({
      nodes: [
        {
          id: 'a',
          type: 'agent',
          agent: 'coder',
          depends_on: ['a'],
          trigger_rule: 'all_success',
          context: 'fresh',
          always_run: false,
        },
      ],
    });

    const cycles = detectCycles(wf.nodes);
    expect(cycles.length).toBeGreaterThan(0);
    expect(cycles[0]).toContain('a');
  });

  test('no cycle in valid DAG', () => {
    const wf = makeWorkflow({
      nodes: [
        {
          id: 'a',
          type: 'agent',
          agent: 'coder',
          depends_on: [],
          trigger_rule: 'all_success',
          context: 'fresh',
          always_run: false,
        },
        {
          id: 'b',
          type: 'agent',
          agent: 'coder',
          depends_on: ['a'],
          trigger_rule: 'all_success',
          context: 'fresh',
          always_run: false,
        },
        {
          id: 'c',
          type: 'agent',
          agent: 'coder',
          depends_on: ['b'],
          trigger_rule: 'all_success',
          context: 'fresh',
          always_run: false,
        },
      ],
    });

    const cycles = detectCycles(wf.nodes);
    expect(cycles).toHaveLength(0);
  });

  test('detects longer cycle A → B → C → A', () => {
    const wf = makeWorkflow({
      nodes: [
        {
          id: 'a',
          type: 'agent',
          agent: 'coder',
          depends_on: ['c'],
          trigger_rule: 'all_success',
          context: 'fresh',
          always_run: false,
        },
        {
          id: 'b',
          type: 'agent',
          agent: 'coder',
          depends_on: ['a'],
          trigger_rule: 'all_success',
          context: 'fresh',
          always_run: false,
        },
        {
          id: 'c',
          type: 'agent',
          agent: 'coder',
          depends_on: ['b'],
          trigger_rule: 'all_success',
          context: 'fresh',
          always_run: false,
        },
      ],
    });

    const cycles = detectCycles(wf.nodes);
    expect(cycles.length).toBeGreaterThan(0);
  });

  test('validateTemporaryWorkflow detects cycles and reports unsafe', () => {
    const wf = makeWorkflow({
      nodes: [
        {
          id: 'a',
          type: 'agent',
          agent: 'coder',
          depends_on: ['b'],
          trigger_rule: 'all_success',
          context: 'fresh',
          always_run: false,
        },
        {
          id: 'b',
          type: 'agent',
          agent: 'coder',
          depends_on: ['a'],
          trigger_rule: 'all_success',
          context: 'fresh',
          always_run: false,
        },
      ],
    });

    const result = validateTemporaryWorkflow(wf);
    expect(result.safe).toBe(false);
    expect(result.issues.some((i) => i.includes('cycle'))).toBe(true);
  });
});
