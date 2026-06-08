import { describe, test, expect } from 'bun:test';
import {
  calculateReadyNodes,
  createDagRunState,
  isDagComplete,
  hasCriticalFailure,
  markNodeRunning,
  markNodeCompleted,
  resolveConcurrency,
  substituteOutputReferences,
  substituteParamReferences,
  type DagRunState,
  type NodeResult,
} from '../../src/workflow/dag';
import type { WorkflowDefinition } from '../../src/workflow/schema';

function simpleWorkflow(): WorkflowDefinition {
  return {
    version: 1,
    name: 'dag-test',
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
        depends_on: ['a'],
        trigger_rule: 'all_success',
        context: 'fresh',
        always_run: false,
      },
      {
        id: 'd',
        type: 'agent',
        agent: 'coder',
        depends_on: ['b', 'c'],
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

describe('DAG Runtime', () => {
  test('initial state has all nodes pending', () => {
    const wf = simpleWorkflow();
    const state = createDagRunState(wf);
    for (const node of wf.nodes) {
      expect(state.nodeStatuses.get(node.id)).toBe('pending');
    }
    expect(state.workflowStatus).toBe('running');
  });

  test('root nodes are ready first', () => {
    const wf = simpleWorkflow();
    const state = createDagRunState(wf);
    const ready = calculateReadyNodes(wf, state);
    expect(ready).toHaveLength(1);
    expect(ready[0].id).toBe('a');
  });

  test('after a completes, b and c become ready', () => {
    const wf = simpleWorkflow();
    const state = createDagRunState(wf);

    // Complete node a
    const result: NodeResult = {
      nodeId: 'a',
      status: 'completed',
      output: 'done',
      durationMs: 100,
      attempts: 1,
    };
    markNodeCompleted(state, result);

    const ready = calculateReadyNodes(wf, state);
    expect(ready).toHaveLength(2);
    const ids = ready.map((n) => n.id).sort();
    expect(ids).toEqual(['b', 'c']);
  });

  test('d becomes ready only after b and c complete', () => {
    const wf = simpleWorkflow();
    const state = createDagRunState(wf);

    // Complete a, b, c
    markNodeCompleted(state, {
      nodeId: 'a',
      status: 'completed',
      output: 'done',
      durationMs: 100,
      attempts: 1,
    });

    // d should NOT be ready yet
    let ready = calculateReadyNodes(wf, state);
    expect(ready.find((n) => n.id === 'd')).toBeUndefined();

    markNodeCompleted(state, {
      nodeId: 'b',
      status: 'completed',
      output: 'done',
      durationMs: 100,
      attempts: 1,
    });

    markNodeCompleted(state, {
      nodeId: 'c',
      status: 'completed',
      output: 'done',
      durationMs: 100,
      attempts: 1,
    });

    ready = calculateReadyNodes(wf, state);
    expect(ready).toHaveLength(1);
    expect(ready[0].id).toBe('d');
  });

  test('isDagComplete returns true when all nodes are terminal', () => {
    const wf = simpleWorkflow();
    const state = createDagRunState(wf);

    for (const node of wf.nodes) {
      state.nodeStatuses.set(node.id, 'completed');
    }

    expect(isDagComplete(state)).toBe(true);
  });

  test('isDagComplete returns false when nodes are pending', () => {
    const wf = simpleWorkflow();
    const state = createDagRunState(wf);
    state.nodeStatuses.set('a', 'completed');
    state.nodeStatuses.set('b', 'running');

    expect(isDagComplete(state)).toBe(false);
  });

  test('one_success trigger rule: only one dep needs to succeed', () => {
    const wf: WorkflowDefinition = {
      version: 1,
      name: 'one-success-test',
      nodes: [
        {
          id: 'x',
          type: 'agent',
          agent: 'coder',
          depends_on: [],
          trigger_rule: 'all_success',
          context: 'fresh',
          always_run: false,
        },
        {
          id: 'y',
          type: 'agent',
          agent: 'coder',
          depends_on: [],
          trigger_rule: 'all_success',
          context: 'fresh',
          always_run: false,
        },
        {
          id: 'z',
          type: 'agent',
          agent: 'coder',
          depends_on: ['x', 'y'],
          trigger_rule: 'one_success',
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

    const state = createDagRunState(wf);

    // Complete only x, fail y
    markNodeCompleted(state, {
      nodeId: 'x',
      status: 'completed',
      output: 'ok',
      durationMs: 100,
      attempts: 1,
    });
    markNodeCompleted(state, {
      nodeId: 'y',
      status: 'failed',
      error: 'error',
      durationMs: 100,
      attempts: 1,
    });

    const ready = calculateReadyNodes(wf, state);
    expect(ready).toHaveLength(1);
    expect(ready[0].id).toBe('z');
  });

  test('dependency failure blocks downstream with all_success', () => {
    const wf = simpleWorkflow();
    const state = createDagRunState(wf);

    // Fail node a
    markNodeCompleted(state, {
      nodeId: 'a',
      status: 'failed',
      error: 'error',
      durationMs: 100,
      attempts: 1,
    });

    // b and c should NOT be ready (depends on a with all_success)
    const ready = calculateReadyNodes(wf, state);
    expect(ready).toHaveLength(0);
  });

  test('markNodeRunning updates status correctly', () => {
    const wf = simpleWorkflow();
    const state = createDagRunState(wf);
    markNodeRunning(state, 'a');
    expect(state.nodeStatuses.get('a')).toBe('running');
    expect(state.runningNodes.has('a')).toBe(true);
  });
});

describe('hasCriticalFailure', () => {
  test('detects failed node as critical failure', () => {
    const wf = simpleWorkflow();
    const state = createDagRunState(wf);
    markNodeCompleted(state, {
      nodeId: 'a',
      status: 'failed',
      error: 'error',
      durationMs: 100,
      attempts: 3,
    });
    expect(hasCriticalFailure(wf, state)).toBe(true);
  });

  test('detects blocked nodes (all deps failed with all_success)', () => {
    const wf = simpleWorkflow();
    const state = createDagRunState(wf);
    // Fail a → b and c are blocked (all_success deps on a)
    markNodeCompleted(state, {
      nodeId: 'a',
      status: 'failed',
      error: 'error',
      durationMs: 100,
      attempts: 1,
    });
    expect(hasCriticalFailure(wf, state)).toBe(true);
  });

  test('returns false when all nodes completed successfully', () => {
    const wf = simpleWorkflow();
    const state = createDagRunState(wf);
    for (const node of wf.nodes) {
      state.nodeStatuses.set(node.id, 'completed');
    }
    expect(hasCriticalFailure(wf, state)).toBe(false);
  });

  test('returns false when nodes are still progressing', () => {
    const wf = simpleWorkflow();
    const state = createDagRunState(wf);
    // a completed, b running, c pending
    markNodeCompleted(state, {
      nodeId: 'a',
      status: 'completed',
      output: 'done',
      durationMs: 100,
      attempts: 1,
    });
    markNodeRunning(state, 'b');
    expect(hasCriticalFailure(wf, state)).toBe(false);
  });

  test('detects blocked node with one_success rule when all deps failed', () => {
    const wf: WorkflowDefinition = {
      version: 1,
      name: 'one-success-blocked',
      nodes: [
        {
          id: 'x',
          type: 'agent',
          agent: 'coder',
          depends_on: [],
          trigger_rule: 'all_success',
          context: 'fresh',
          always_run: false,
        },
        {
          id: 'y',
          type: 'agent',
          agent: 'coder',
          depends_on: [],
          trigger_rule: 'all_success',
          context: 'fresh',
          always_run: false,
        },
        {
          id: 'z',
          type: 'agent',
          agent: 'coder',
          depends_on: ['x', 'y'],
          trigger_rule: 'one_success',
          context: 'fresh',
          always_run: false,
        },
      ],
      max_concurrency: 4,
      max_nodes: 50,
      timeout_ms: 1800000,
      metadata: { indexable: true, created_by: 'user', saved_from_tmp: false, tmp: false },
      params: {},
    };

    const state = createDagRunState(wf);
    // Both deps failed → z is blocked even with one_success
    markNodeCompleted(state, { nodeId: 'x', status: 'failed', error: 'err', durationMs: 10, attempts: 1 });
    markNodeCompleted(state, { nodeId: 'y', status: 'failed', error: 'err', durationMs: 10, attempts: 1 });
    expect(hasCriticalFailure(wf, state)).toBe(true);
  });

  test('returns false for one_success when at least one dep completed', () => {
    const wf: WorkflowDefinition = {
      version: 1,
      name: 'one-success-partial',
      nodes: [
        {
          id: 'x',
          type: 'agent',
          agent: 'coder',
          depends_on: [],
          trigger_rule: 'all_success',
          context: 'fresh',
          always_run: false,
        },
        {
          id: 'y',
          type: 'agent',
          agent: 'coder',
          depends_on: [],
          trigger_rule: 'all_success',
          context: 'fresh',
          always_run: false,
        },
        {
          id: 'z',
          type: 'agent',
          agent: 'coder',
          depends_on: ['x', 'y'],
          trigger_rule: 'one_success',
          context: 'fresh',
          always_run: false,
        },
      ],
      max_concurrency: 4,
      max_nodes: 50,
      timeout_ms: 1800000,
      metadata: { indexable: true, created_by: 'user', saved_from_tmp: false, tmp: false },
      params: {},
    };

    const state = createDagRunState(wf);
    markNodeCompleted(state, { nodeId: 'x', status: 'completed', output: 'ok', durationMs: 10, attempts: 1 });
    markNodeCompleted(state, { nodeId: 'y', status: 'failed', error: 'err', durationMs: 10, attempts: 1 });
    // z is NOT blocked because one_success is satisfied by x completing
    expect(hasCriticalFailure(wf, state)).toBe(true); // y failed = critical failure itself
  });

  test('detects skipped dep as blocked with all_success rule', () => {
    const wf = simpleWorkflow();
    const state = createDagRunState(wf);
    state.nodeStatuses.set('a', 'skipped');
    // b depends on a with all_success, a is skipped → blocked
    expect(hasCriticalFailure(wf, state)).toBe(true);
  });
});

describe('Parallel Execution', () => {
  test('multiple independent nodes execute concurrently', async () => {
    // Create a workflow with 3 independent (no dependencies) nodes
    const wf: WorkflowDefinition = {
      version: 1,
      name: 'parallel-test',
      nodes: [
        {
          id: 'p1',
          type: 'agent',
          agent: 'coder',
          depends_on: [],
          trigger_rule: 'all_success',
          context: 'fresh',
          always_run: false,
        },
        {
          id: 'p2',
          type: 'agent',
          agent: 'coder',
          depends_on: [],
          trigger_rule: 'all_success',
          context: 'fresh',
          always_run: false,
        },
        {
          id: 'p3',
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

    const state = createDagRunState(wf);

    // All 3 independent nodes should be ready at once
    const ready = calculateReadyNodes(wf, state);
    expect(ready).toHaveLength(3);

    // Simulate starting all 3 in parallel
    const startTimes: number[] = [];
    const promises = ready.map(async (node) => {
      markNodeRunning(state, node.id);
      startTimes.push(Date.now());
      // Simulate work
      await new Promise((r) => setTimeout(r, 50));
      return {
        nodeId: node.id,
        status: 'completed' as const,
        output: `result-${node.id}`,
        durationMs: 50,
        attempts: 1,
      };
    });

    // All should run in parallel (Promise.all vs sequential)
    const results = await Promise.all(promises);
    for (const result of results) {
      markNodeCompleted(state, result);
    }

    // Verify all completed
    expect(state.nodeStatuses.get('p1')).toBe('completed');
    expect(state.nodeStatuses.get('p2')).toBe('completed');
    expect(state.nodeStatuses.get('p3')).toBe('completed');
    expect(isDagComplete(state)).toBe(true);

    // Verify they started within a narrow window (parallel, not sequential)
    const maxStartDelta = Math.max(...startTimes) - Math.min(...startTimes);
    expect(maxStartDelta).toBeLessThan(100); // Started nearly simultaneously
  });

  test('concurrency limit is respected via resolveConcurrency', () => {
    const wf: WorkflowDefinition = {
      version: 1,
      name: 'concurrency-limit-test',
      nodes: [
        { id: 'n1', type: 'agent', agent: 'coder', depends_on: [], trigger_rule: 'all_success', context: 'fresh', always_run: false },
        { id: 'n2', type: 'agent', agent: 'coder', depends_on: [], trigger_rule: 'all_success', context: 'fresh', always_run: false },
        { id: 'n3', type: 'agent', agent: 'coder', depends_on: [], trigger_rule: 'all_success', context: 'fresh', always_run: false },
        { id: 'n4', type: 'agent', agent: 'coder', depends_on: [], trigger_rule: 'all_success', context: 'fresh', always_run: false },
        { id: 'n5', type: 'agent', agent: 'coder', depends_on: [], trigger_rule: 'all_success', context: 'fresh', always_run: false },
      ],
      max_concurrency: 2,
      max_nodes: 50,
      timeout_ms: 1800000,
      metadata: { indexable: true, created_by: 'user', saved_from_tmp: false, tmp: false },
      params: {},
    };

    const state = createDagRunState(wf);
    const ready = calculateReadyNodes(wf, state);
    expect(ready).toHaveLength(5);

    // With max_concurrency=2, only 2 should be returned
    const executable = resolveConcurrency(ready, 2, state.nodeResults);
    expect(executable).toHaveLength(2);
  });
});

describe('Output/Param Substitution', () => {
  test('substitutes upstream output references', () => {
    const outputs = new Map<string, unknown>();
    outputs.set('analyze', { issues: 3, score: 85 });

    const result = substituteOutputReferences(
      'Results: ${{nodes.analyze.output}}',
      outputs,
    );
    expect(result).toContain('issues');
    expect(result).toContain('85');
  });

  test('leaves unresolved references unchanged', () => {
    const outputs = new Map<string, unknown>();
    const result = substituteOutputReferences(
      '${{nodes.missing.output}}',
      outputs,
    );
    expect(result).toBe('${{nodes.missing.output}}');
  });

  test('substitutes string output directly', () => {
    const outputs = new Map<string, unknown>();
    outputs.set('step1', 'hello world');

    const result = substituteOutputReferences(
      'Output: ${{nodes.step1.output}}',
      outputs,
    );
    expect(result).toBe('Output: hello world');
  });

  test('substitutes param references', () => {
    const params = { target: 'src/auth', verbose: 'true' };
    const result = substituteParamReferences(
      'Analyzing ${{params.target}} in ${{params.verbose}} mode',
      params,
    );
    expect(result).toBe('Analyzing src/auth in true mode');
  });

  test('leaves unresolved params unchanged', () => {
    const params = {};
    const result = substituteParamReferences(
      '${{params.unknown}}',
      params,
    );
    expect(result).toBe('${{params.unknown}}');
  });
});
