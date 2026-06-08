import { describe, test, expect, beforeAll, afterAll } from 'bun:test';
import {
  discoverWorkflows,
  type WorkflowRoot,
} from '../../src/workflow/discovery';
import {
  existsSync,
  mkdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';

const TMP_BASE = `/tmp/wf-discovery-test-${Date.now()}`;

beforeAll(() => {
  mkdirSync(join(TMP_BASE, 'bundled'), { recursive: true });
  mkdirSync(join(TMP_BASE, 'user'), { recursive: true });
  mkdirSync(join(TMP_BASE, 'project'), { recursive: true });
});

afterAll(() => {
  rmSync(TMP_BASE, { recursive: true, force: true });
});

describe('Workflow Discovery', () => {
  test('discovers workflows from single root', () => {
    const bundledRoot = join(TMP_BASE, 'bundled');
    writeFileSync(
      join(bundledRoot, 'index.yaml'),
      JSON.stringify({
        version: 1,
        workflows: [
          {
            name: 'test-workflow',
            file: 'test.yaml',
            description: 'A test workflow',
            tags: ['test'],
            enabled: true,
          },
        ],
      }),
      'utf-8',
    );

    const roots: WorkflowRoot[] = [
      { kind: 'bundled', path: bundledRoot },
    ];

    const parseYaml = (content: string) => JSON.parse(content);

    const result = discoverWorkflows(roots, parseYaml);
    expect(result.size).toBe(1);
    expect(result.get('test-workflow')).toBeDefined();
    expect(result.get('test-workflow')!.root.kind).toBe('bundled');
  });

  test('project root overrides user root', () => {
    const userRoot = join(TMP_BASE, 'user');
    const projectRoot = join(TMP_BASE, 'project');

    writeFileSync(
      join(userRoot, 'index.yaml'),
      JSON.stringify({
        version: 1,
        workflows: [
          {
            name: 'review',
            file: 'review-v1.yaml',
            description: 'User review v1',
            enabled: true,
          },
        ],
      }),
      'utf-8',
    );

    writeFileSync(
      join(projectRoot, 'index.yaml'),
      JSON.stringify({
        version: 1,
        workflows: [
          {
            name: 'review',
            file: 'review-v2.yaml',
            description: 'Project review v2',
            enabled: true,
          },
        ],
      }),
      'utf-8',
    );

    const roots: WorkflowRoot[] = [
      { kind: 'user', path: userRoot },
      { kind: 'project', path: projectRoot },
    ];

    const parseYaml = (content: string) => JSON.parse(content);

    const result = discoverWorkflows(roots, parseYaml);
    expect(result.size).toBe(1);
    // Project root should override user root
    expect(result.get('review')!.root.kind).toBe('project');
    expect(result.get('review')!.item.description).toBe(
      'Project review v2',
    );
  });

  test('excludes disabled workflows', () => {
    const root = join(TMP_BASE, 'disabled-test');
    mkdirSync(root, { recursive: true });

    writeFileSync(
      join(root, 'index.yaml'),
      JSON.stringify({
        version: 1,
        workflows: [
          {
            name: 'enabled-wf',
            file: 'enabled.yaml',
            enabled: true,
          },
          {
            name: 'disabled-wf',
            file: 'disabled.yaml',
            enabled: false,
          },
        ],
      }),
      'utf-8',
    );

    const roots: WorkflowRoot[] = [
      { kind: 'bundled', path: root },
    ];

    const parseYaml = (content: string) => JSON.parse(content);

    const result = discoverWorkflows(roots, parseYaml);
    expect(result.size).toBe(1);
    expect(result.has('enabled-wf')).toBe(true);
    expect(result.has('disabled-wf')).toBe(false);
  });

  test('handles missing index gracefully', () => {
    const roots: WorkflowRoot[] = [
      { kind: 'bundled', path: '/nonexistent/path' },
    ];

    const parseYaml = (content: string) => JSON.parse(content);

    const result = discoverWorkflows(roots, parseYaml);
    expect(result.size).toBe(0);
  });

  test('handles invalid index data gracefully', () => {
    const root = join(TMP_BASE, 'invalid-test');
    mkdirSync(root, { recursive: true });

    writeFileSync(
      join(root, 'index.yaml'),
      'not valid yaml or json',
      'utf-8',
    );

    const roots: WorkflowRoot[] = [
      { kind: 'bundled', path: root },
    ];

    const parseYaml = () => {
      throw new Error('Parse error');
    };

    const result = discoverWorkflows(roots, parseYaml);
    expect(result.size).toBe(0);
  });
});
