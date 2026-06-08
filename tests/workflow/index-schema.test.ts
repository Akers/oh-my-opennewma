import { describe, test, expect } from 'bun:test';
import {
  WorkflowIndexSchema,
  parseWorkflowIndex,
  safeParseWorkflowIndex,
} from '../../src/workflow/index-schema';

describe('Workflow Index Schema', () => {
  test('accepts a valid workflow index', () => {
    const index = {
      version: 1,
      updated_at: '2025-01-01T00:00:00Z',
      workflows: [
        {
          name: 'code-review',
          file: 'code-review.yaml',
          description: 'Automated code review workflow',
          tags: ['review', 'quality'],
          triggers: {
            slash_commands: ['/review'],
            phrases: ['review my code', 'check code quality'],
          },
          when_to_use: ['When you need a code review'],
          when_not_to_use: ['When doing quick fixes'],
          inputs: {
            required: ['target'],
            optional: ['style'],
          },
          agent_preferences: ['coder'],
          safety: {
            requires_approval: false,
            mutates_workspace: false,
          },
          enabled: true,
        },
      ],
    };

    const result = safeParseWorkflowIndex(index);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.workflows).toHaveLength(1);
      expect(result.data.workflows[0].name).toBe('code-review');
    }
  });

  test('applies defaults for optional fields', () => {
    const index = {
      version: 1,
      workflows: [
        {
          name: 'minimal',
          file: 'minimal.yaml',
        },
      ],
    };

    const result = parseWorkflowIndex(index);
    expect(result.workflows[0].description).toBe('');
    expect(result.workflows[0].tags).toEqual([]);
    expect(result.workflows[0].triggers.slash_commands).toEqual([]);
    expect(result.workflows[0].triggers.phrases).toEqual([]);
    expect(result.workflows[0].when_to_use).toEqual([]);
    expect(result.workflows[0].when_not_to_use).toEqual([]);
    expect(result.workflows[0].inputs.required).toEqual([]);
    expect(result.workflows[0].inputs.optional).toEqual([]);
    expect(result.workflows[0].agent_preferences).toEqual([]);
    expect(result.workflows[0].safety.requires_approval).toBe(false);
    expect(result.workflows[0].safety.mutates_workspace).toBe(false);
    expect(result.workflows[0].enabled).toBe(true);
  });

  test('rejects wrong version', () => {
    const index = { version: 2, workflows: [] };
    const result = safeParseWorkflowIndex(index);
    expect(result.success).toBe(false);
  });

  test('rejects workflow missing name', () => {
    const index = {
      version: 1,
      workflows: [{ file: 'test.yaml' }],
    };
    const result = safeParseWorkflowIndex(index);
    expect(result.success).toBe(false);
  });

  test('accepts empty workflows array', () => {
    const index = { version: 1, workflows: [] };
    const result = safeParseWorkflowIndex(index);
    expect(result.success).toBe(true);
  });
});
