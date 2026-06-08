import { describe, test, expect } from 'bun:test';
import { formatIndexAsYaml } from '../../src/workflow/save';
import type { WorkflowIndexItem } from '../../src/workflow/index-schema';

function makeIndexItem(overrides: Partial<WorkflowIndexItem> = {}): WorkflowIndexItem {
  return {
    name: 'test-workflow',
    file: 'test-workflow.yaml',
    description: 'A test workflow',
    tags: ['test', 'example'],
    triggers: {
      slash_commands: ['/test'],
      phrases: ['run test'],
    },
    when_to_use: ['when testing'],
    when_not_to_use: ['in production'],
    inputs: {
      required: ['input1'],
      optional: ['input2'],
    },
    agent_preferences: ['coder'],
    safety: {
      requires_approval: false,
      mutates_workspace: true,
    },
    enabled: true,
    ...overrides,
  };
}

describe('YAML Format', () => {
  test('formatIndexAsYaml produces valid YAML with version', () => {
    const yaml = formatIndexAsYaml({
      version: 1,
      updated_at: '2025-01-01T00:00:00Z',
      workflows: [makeIndexItem()],
    });

    // Should start with version
    expect(yaml).toContain('version: 1');
    expect(yaml).toContain('updated_at: "2025-01-01T00:00:00Z"');
    expect(yaml).toContain('workflows:');
  });

  test('formatIndexAsYaml encodes workflow entries correctly', () => {
    const yaml = formatIndexAsYaml({
      version: 1,
      workflows: [makeIndexItem()],
    });

    expect(yaml).toContain('name: "test-workflow"');
    expect(yaml).toContain('file: "test-workflow.yaml"');
    expect(yaml).toContain('description: "A test workflow"');
    expect(yaml).toContain('enabled: true');
  });

  test('formatIndexAsYaml handles special characters', () => {
    const yaml = formatIndexAsYaml({
      version: 1,
      workflows: [makeIndexItem({
        description: 'Contains "quotes" and \\backslash\\',
        tags: ['tag with "special" chars'],
      })],
    });

    // Quotes should be escaped
    expect(yaml).toContain('\\"quotes\\"');
    expect(yaml).toContain('\\\\backslash\\\\');
  });

  test('formatIndexAsYaml handles empty workflows list', () => {
    const yaml = formatIndexAsYaml({
      version: 1,
      workflows: [],
    });

    expect(yaml).toContain('version: 1');
    expect(yaml).toContain('workflows:');
    // Should not contain any workflow entries
    expect(yaml).not.toContain('name:');
  });

  test('output is parseable as YAML', () => {
    const yaml = formatIndexAsYaml({
      version: 1,
      updated_at: '2025-06-06T00:00:00Z',
      workflows: [makeIndexItem()],
    });

    // Verify basic YAML structure: no trailing commas, proper key: value pairs
    const lines = yaml.split('\n');
    for (const line of lines) {
      if (line.includes(':')) {
        // Key-value lines should have format: key: value or key: (for blocks)
        const match = line.match(/^\s*(\w+):\s*(.*)/);
        if (match) {
          // If there's a value after colon, it should be properly quoted or boolean/number
          const value = match[2];
          if (value && !value.startsWith('"') && value !== 'true' && value !== 'false' && !/^\d+$/.test(value)) {
            // Non-quoted string values should be empty (block indicators)
            expect(value).toBe('');
          }
        }
      }
    }
  });
});
