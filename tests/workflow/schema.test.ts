import { describe, test, expect } from 'bun:test';
import {
  WorkflowSchema,
  parseWorkflowYaml,
  safeParseWorkflowYaml,
  type WorkflowDefinition,
} from '../../src/workflow/schema';

/** Minimal valid workflow */
function validWorkflow(): WorkflowDefinition {
  return {
    version: 1,
    name: 'test-workflow',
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
  };
}

describe('Workflow Schema Validation', () => {
  test('accepts a minimal valid workflow', () => {
    const w = validWorkflow();
    const result = safeParseWorkflowYaml(w);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.name).toBe('test-workflow');
      expect(result.data.nodes).toHaveLength(1);
    }
  });

  test('rejects missing version', () => {
    const w = validWorkflow() as Record<string, unknown>;
    delete w.version;
    const result = safeParseWorkflowYaml(w);
    expect(result.success).toBe(false);
  });

  test('rejects invalid version number', () => {
    const w = validWorkflow();
    (w as Record<string, unknown>).version = 2;
    const result = safeParseWorkflowYaml(w);
    expect(result.success).toBe(false);
  });

  test('rejects empty name', () => {
    const w = validWorkflow();
    w.name = '';
    const result = safeParseWorkflowYaml(w);
    expect(result.success).toBe(false);
  });

  test('rejects non-kebab-case name', () => {
    const w = validWorkflow();
    w.name = 'MyWorkflow';
    const result = safeParseWorkflowYaml(w);
    expect(result.success).toBe(false);
  });

  test('rejects name starting with number', () => {
    const w = validWorkflow();
    w.name = '1-workflow';
    const result = safeParseWorkflowYaml(w);
    expect(result.success).toBe(false);
  });

  test('accepts valid kebab-case name', () => {
    const w = validWorkflow();
    w.name = 'my-awesome-workflow';
    const result = safeParseWorkflowYaml(w);
    expect(result.success).toBe(true);
  });

  test('rejects empty nodes array', () => {
    const w = validWorkflow();
    w.nodes = [];
    const result = safeParseWorkflowYaml(w);
    expect(result.success).toBe(false);
  });

  test('applies defaults for optional fields', () => {
    const w = {
      version: 1,
      name: 'defaults-test',
      nodes: [
        {
          id: 'n1',
          type: 'agent',
          agent: 'coder',
        },
      ],
    };
    const result = parseWorkflowYaml(w);
    expect(result.max_concurrency).toBe(4);
    expect(result.max_nodes).toBe(50);
    expect(result.timeout_ms).toBe(1800000);
    expect(result.metadata.indexable).toBe(true);
    expect(result.metadata.created_by).toBe('user');
    expect(result.metadata.saved_from_tmp).toBe(false);
    expect(result.metadata.tmp).toBe(false);
    expect(result.params).toEqual({});
  });

  test('validates agent node requires agent field', () => {
    const w = validWorkflow();
    (w.nodes[0] as Record<string, unknown>).type = 'agent';
    delete (w.nodes[0] as Record<string, unknown>).agent;
    const result = safeParseWorkflowYaml(w);
    expect(result.success).toBe(false);
  });

  test('validates script node requires script field', () => {
    const w = validWorkflow();
    w.nodes = [
      {
        id: 's1',
        type: 'script',
        script: 'echo hello',
        depends_on: [],
        trigger_rule: 'all_success',
        context: 'fresh',
        always_run: false,
      },
    ];
    const result = safeParseWorkflowYaml(w);
    expect(result.success).toBe(true);
  });

  test('validates approval node', () => {
    const w = validWorkflow();
    w.nodes = [
      {
        id: 'a1',
        type: 'approval',
        prompt: 'Please approve',
        depends_on: [],
        trigger_rule: 'all_success',
        always_run: false,
      },
    ];
    const result = safeParseWorkflowYaml(w);
    expect(result.success).toBe(true);
  });

  test('validates shell node requires command field', () => {
    const w = validWorkflow();
    w.nodes = [
      {
        id: 'sh1',
        type: 'shell',
        command: 'ls -la',
        depends_on: [],
        trigger_rule: 'all_success',
        context: 'fresh',
        always_run: false,
      },
    ];
    const result = safeParseWorkflowYaml(w);
    expect(result.success).toBe(true);
  });

  test('rejects unknown node type', () => {
    const w = validWorkflow();
    (w.nodes[0] as Record<string, unknown>).type = 'unknown';
    const result = safeParseWorkflowYaml(w);
    expect(result.success).toBe(false);
  });

  test('validates metadata defaults', () => {
    const w = validWorkflow();
    const result = parseWorkflowYaml(w);
    expect(result.metadata.indexable).toBe(true);
    expect(result.metadata.created_by).toBe('user');
    expect(result.metadata.tmp).toBe(false);
    expect(result.metadata.saved_from_tmp).toBe(false);
  });

  test('validates params schema', () => {
    const w = validWorkflow();
    w.params = {
      target: { type: 'string', required: true },
      verbose: { type: 'boolean', required: false, default: false },
    };
    const result = safeParseWorkflowYaml(w);
    expect(result.success).toBe(true);
  });

  test('validates trigger rules', () => {
    const rules = [
      'all_success',
      'one_success',
      'none_failed_min_one_success',
      'all_done',
    ];
    for (const rule of rules) {
      const w = validWorkflow();
      (w.nodes[0] as Record<string, unknown>).trigger_rule = rule;
      const result = safeParseWorkflowYaml(w);
      expect(result.success).toBe(true);
    }
  });

  test('rejects invalid trigger rule', () => {
    const w = validWorkflow();
    (w.nodes[0] as Record<string, unknown>).trigger_rule =
      'invalid_rule';
    const result = safeParseWorkflowYaml(w);
    expect(result.success).toBe(false);
  });

  test('validates retry configuration', () => {
    const w = validWorkflow();
    (w.nodes[0] as Record<string, unknown>).retry = {
      max_attempts: 3,
      delay_ms: 5000,
      timeout_ms: 60000,
    };
    const result = safeParseWorkflowYaml(w);
    expect(result.success).toBe(true);
  });

  test('field-path errors in invalid workflow', () => {
    const w = {
      version: 1,
      name: 'bad-workflow',
      nodes: [
        {
          id: '',
          type: 'agent',
          // missing agent field
        },
      ],
    };
    const result = safeParseWorkflowYaml(w);
    expect(result.success).toBe(false);
    if (!result.success) {
      // Zod should report path information
      expect(result.error.issues.length).toBeGreaterThan(0);
    }
  });

  test('discriminatedUnion provides clear error for invalid node type', () => {
    const w = {
      version: 1,
      name: 'bad-type-test',
      nodes: [
        {
          id: 'n1',
          type: 'invalid_type',
        },
      ],
    };
    const result = safeParseWorkflowYaml(w);
    expect(result.success).toBe(false);
    if (!result.success) {
      const errMsg = result.error.issues.map((i) => i.message).join('; ');
      // discriminatedUnion should clearly indicate the type mismatch
      // (not enumerate all 8 sub-schema errors like z.union would)
      expect(result.error.issues.length).toBeLessThanOrEqual(2);
    }
  });

  test('discriminatedUnion provides clear error for unknown discriminator value', () => {
    const w = {
      version: 1,
      name: 'unknown-discriminator',
      nodes: [
        {
          id: 'n1',
          type: 'nonexistent',
          agent: 'coder',
        },
      ],
    };
    const result = safeParseWorkflowYaml(w);
    expect(result.success).toBe(false);
    if (!result.success) {
      // discriminatedUnion clearly lists valid options
      const errorStr = JSON.stringify(result.error.issues);
      expect(errorStr).toContain('invalid_union_discriminator');
      // Lists the valid options instead of 8 sub-schema errors
      expect(errorStr).toContain('agent');
      expect(errorStr).toContain('workflow');
      // Only ONE error, not 8
      expect(result.error.issues.length).toBe(1);
    }
  });

  test('type narrowing works for discriminated union', () => {
    const w = validWorkflow();
    const parsed = parseWorkflowYaml(w);
    const node = parsed.nodes[0];

    // TypeScript should narrow to AgentNode after this check
    if (node.type === 'agent') {
      expect(node.agent).toBe('coder');
      // node.agent should be typed as string, not any
      expect(typeof node.agent).toBe('string');
    }
  });
});
