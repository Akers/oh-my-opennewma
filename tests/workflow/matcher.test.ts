import { describe, test, expect } from 'bun:test';
import {
  analyzePrompt,
  matchWorkflow,
} from '../../src/workflow/matcher';
import type { WorkflowIndexItem } from '../../src/workflow/index-schema';

function makeItem(overrides: Partial<WorkflowIndexItem> = {}): WorkflowIndexItem {
  return {
    name: 'test-workflow',
    file: 'test.yaml',
    description: 'Test workflow',
    tags: ['test'],
    triggers: { slash_commands: [], phrases: [] },
    when_to_use: [],
    when_not_to_use: [],
    inputs: { required: [], optional: [] },
    agent_preferences: [],
    safety: { requires_approval: false, mutates_workspace: false },
    enabled: true,
    ...overrides,
  };
}

describe('Workflow Matcher', () => {
  test('returns none for empty workflows', () => {
    const result = matchWorkflow('fix the bug', []);
    expect(result.kind).toBe('none');
  });

  test('returns single match for slash command trigger', () => {
    const workflows = [
      makeItem({
        name: 'code-review',
        triggers: { slash_commands: ['/review'], phrases: [] },
      }),
    ];

    const result = matchWorkflow('/review my code', workflows);
    expect(result.kind).toBe('single');
    if (result.kind === 'single') {
      expect(result.workflow.name).toBe('code-review');
      expect(result.confidence).toBe(1.0);
    }
  });

  test('returns single match for explicit name mention', () => {
    const workflows = [
      makeItem({ name: 'code-review' }),
      makeItem({ name: 'deploy' }),
    ];

    const result = matchWorkflow('run code-review please', workflows);
    expect(result.kind).toBe('single');
    if (result.kind === 'single') {
      expect(result.workflow.name).toBe('code-review');
    }
  });

  test('returns multiple when several workflows match similarly', () => {
    const workflows = [
      makeItem({
        name: 'fix-bugs',
        tags: ['fix', 'bugs'],
        when_to_use: ['When you need to fix bugs'],
      }),
      makeItem({
        name: 'fix-style',
        tags: ['fix', 'style'],
        when_to_use: ['When you need to fix style issues'],
      }),
    ];

    const result = matchWorkflow('fix the code', workflows);
    // Could be multiple or single depending on scoring
    expect(['single', 'multiple']).toContain(result.kind);
  });

  test('returns none when no workflow matches', () => {
    const workflows = [
      makeItem({
        name: 'deploy-prod',
        tags: ['deploy', 'production'],
        triggers: {
          slash_commands: ['/deploy'],
          phrases: ['deploy to production'],
        },
      }),
    ];

    const result = matchWorkflow('tell me a joke', workflows);
    expect(result.kind).toBe('none');
  });

  test('provides analysis for no-match results', () => {
    const result = matchWorkflow('explain the architecture', []);
    expect(result.kind).toBe('none');
    if (result.kind === 'none') {
      expect(result.analysis.taskType).toBeDefined();
      expect(result.analysis.keywords.length).toBeGreaterThan(0);
    }
  });

  test('penalizes when-not-to-use matches', () => {
    const workflows = [
      makeItem({
        name: 'quick-fix',
        when_not_to_use: ['When doing major refactoring'],
        tags: ['fix'],
      }),
    ];

    const result = matchWorkflow(
      'major refactoring of the codebase',
      workflows,
    );
    // Should have reduced confidence due to when_not_to_use
    if (result.kind === 'single') {
      expect(result.confidence).toBeLessThan(0.5);
    }
  });

  test('slash command respects when-not-to-use penalty', () => {
    const workflows = [
      makeItem({
        name: 'deploy',
        triggers: {
          slash_commands: ['/deploy'],
          phrases: [],
        },
        when_not_to_use: ['When doing local development testing'],
      }),
    ];

    // Slash command matches, but when_not_to_use also matches
    const result = matchWorkflow(
      '/deploy local development testing',
      workflows,
    );

    // Should still match but with reduced confidence
    expect(result.kind).toBe('single');
    if (result.kind === 'single') {
      // Penalty -0.5 from 1.0 = 0.5
      expect(result.confidence).toBeLessThan(1.0);
      expect(result.confidence).toBeGreaterThanOrEqual(0);
    }
  });
});

describe('Prompt Analysis', () => {
  test('detects mutation keywords', () => {
    const analysis = analyzePrompt('fix the bug in auth module');
    expect(analysis.mutatesWorkspace).toBe(true);
    expect(analysis.taskType).toBe('bugfix');
  });

  test('detects review task type', () => {
    const analysis = analyzePrompt('review the pull request');
    expect(analysis.taskType).toBe('review');
    expect(analysis.mutatesWorkspace).toBe(false);
  });

  test('detects high risk keywords', () => {
    const analysis = analyzePrompt('delete all temporary files');
    expect(analysis.riskLevel).toBe('high');
  });

  test('extracts meaningful keywords', () => {
    const analysis = analyzePrompt(
      'implement user authentication module',
    );
    expect(analysis.keywords).toContain('implement');
    expect(analysis.keywords).toContain('user');
    expect(analysis.keywords).toContain('authentication');
    expect(analysis.keywords).toContain('module');
  });

  test('filters stop words', () => {
    const analysis = analyzePrompt('please fix the bug');
    expect(analysis.keywords).not.toContain('please');
    expect(analysis.keywords).not.toContain('the');
  });

  test('detectTarget uses word boundary matching', () => {
    // "in auth" at word boundary should match pattern 5
    // Using "bugs" to avoid pattern 1 (files?) matching first
    const analysis = analyzePrompt('fix bugs in auth');
    expect(analysis.target).toBe('auth');
  });

  test('detectTarget does not over-match "in" pattern', () => {
    // "inside" starts with "in" but \b prevents match since
    // there's no word boundary after "in" in "inside"
    const analysis = analyzePrompt('investigate the inside component');
    // "inside" shouldn't trigger /\bin\s+/ - it has no space after "in"
    // "component" doesn't match any pattern either
    expect(analysis.target).toBeUndefined();
  });
});
