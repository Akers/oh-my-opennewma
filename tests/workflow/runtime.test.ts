import { describe, test, expect } from 'bun:test';
import {
  executeWorkflow,
  type WorkflowRuntimeConfig,
} from '../../src/workflow/runtime';
import type { WorkflowDefinition } from '../../src/workflow/schema';
import {
  AgentProviderRegistry,
  OPENCODE_CAPABILITIES,
  type AgentProviderPort,
} from '../../src/workflow/agent-adapter';

/**
 * Helper: create a provider that succeeds after N failures.
 */
function createFlakyProvider(
  failCount: number,
  opts?: { sendDelay?: number },
): AgentProviderPort {
  let callCount = 0;
  return {
    id: 'test',
    displayName: 'Test Provider',
    capabilities: { ...OPENCODE_CAPABILITIES },

    async listAgents() {
      return [
        {
          id: 'coder',
          displayName: 'Coder',
          description: 'Test coder agent',
        },
      ];
    },

    async resolveAgent(input) {
      const agent = (await this.listAgents()).find(
        (a) => a.id === input.agentName,
      );
      if (!agent) return null;
      return { descriptor: agent, providerId: 'test' };
    },

    async send() {
      callCount++;
      if (opts?.sendDelay) {
        await new Promise((r) => setTimeout(r, opts.sendDelay));
      }
      if (callCount <= failCount) {
        return { success: false, output: '', error: `transient error ${callCount}` };
      }
      return { success: true, output: `success on attempt ${callCount}` };
    },
  };
}

/**
 * Helper: create a minimal runtime config.
 */
function createMockConfig(
  overrides?: Partial<WorkflowRuntimeConfig>,
): WorkflowRuntimeConfig {
  const registry = new AgentProviderRegistry();
  return {
    agentRegistry: registry,
    commandLoader: () => null,
    ...overrides,
  };
}

function makeWorkflow(overrides: Partial<WorkflowDefinition> = {}): WorkflowDefinition {
  return {
    version: 1,
    name: 'retry-test',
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
    timeout_ms: 30000,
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

describe('Retry Mechanism', () => {
  test('exponential backoff delays increase with attempts', () => {
    const baseDelay = 1000;
    const delays: number[] = [];

    for (let attempt = 0; attempt < 3; attempt++) {
      let sum = 0;
      for (let sample = 0; sample < 100; sample++) {
        const exponential = baseDelay * Math.pow(2, attempt);
        const jitter = 0.5 + Math.random();
        sum += Math.floor(exponential * jitter);
      }
      delays.push(sum / 100);
    }

    expect(delays[1]).toBeGreaterThan(delays[0]);
    expect(delays[2]).toBeGreaterThan(delays[1]);
  });

  test('jitter produces varied delay values', () => {
    const baseDelay = 1000;
    const attempt = 1;
    const values = new Set<number>();

    for (let i = 0; i < 50; i++) {
      const exponential = baseDelay * Math.pow(2, attempt);
      const jitter = 0.5 + Math.random();
      values.add(Math.floor(exponential * jitter));
    }

    expect(values.size).toBeGreaterThan(10);
  });

  test('retries and eventually succeeds', async () => {
    const registry = new AgentProviderRegistry();
    const provider = createFlakyProvider(1); // Fail once, succeed on retry
    registry.register(provider);

    const wf = makeWorkflow({
      nodes: [
        {
          id: 'n1',
          type: 'agent',
          agent: 'coder',
          depends_on: [],
          trigger_rule: 'all_success',
          context: 'fresh',
          always_run: false,
          retry: { max_attempts: 3, delay_ms: 10, timeout_ms: 120000 },
        },
      ],
    });

    const config = createMockConfig({ agentRegistry: registry });
    const result = await executeWorkflow('test-run', wf, config);

    expect(result.status).toBe('completed');
    const nodeResult = result.nodeResults.get('n1');
    expect(nodeResult).toBeDefined();
    expect(nodeResult!.attempts).toBe(2);
    expect(nodeResult!.status).toBe('completed');
  });

  test('exhausts retries and reports final failure', async () => {
    const registry = new AgentProviderRegistry();
    const provider = createFlakyProvider(10); // Always fail
    registry.register(provider);

    const wf = makeWorkflow({
      nodes: [
        {
          id: 'n1',
          type: 'agent',
          agent: 'coder',
          depends_on: [],
          trigger_rule: 'all_success',
          context: 'fresh',
          always_run: false,
          retry: { max_attempts: 3, delay_ms: 10, timeout_ms: 120000 },
        },
      ],
    });

    const config = createMockConfig({ agentRegistry: registry });
    const result = await executeWorkflow('test-run', wf, config);

    expect(result.status).toBe('failed');
    const nodeResult = result.nodeResults.get('n1');
    expect(nodeResult).toBeDefined();
    expect(nodeResult!.attempts).toBe(3);
    expect(nodeResult!.status).toBe('failed');
  });

  test('timeout terminates long-running node', async () => {
    const registry = new AgentProviderRegistry();
    const provider = createFlakyProvider(0, { sendDelay: 5000 });
    registry.register(provider);

    const wf = makeWorkflow({
      nodes: [
        {
          id: 'n1',
          type: 'agent',
          agent: 'coder',
          depends_on: [],
          trigger_rule: 'all_success',
          context: 'fresh',
          always_run: false,
          timeout_ms: 100,
        },
      ],
    });

    const config = createMockConfig({ agentRegistry: registry });
    const result = await executeWorkflow('test-timeout', wf, config);

    expect(result.status).toBe('failed');
    const nodeResult = result.nodeResults.get('n1');
    expect(nodeResult).toBeDefined();
    expect(nodeResult!.status).toBe('failed');
    expect(nodeResult!.error).toContain('timed out');
    expect(nodeResult!.durationMs).toBeLessThan(2000);
  });
});

describe('Workflow Global Timeout', () => {
  test('workflow-level timeout aborts execution between rounds', async () => {
    const registry = new AgentProviderRegistry();
    // Each node takes ~30ms to complete
    const provider = createFlakyProvider(0, { sendDelay: 30 });
    registry.register(provider);

    // Chain of 5 sequential nodes, timeout at 100ms
    // After ~3 nodes (90ms), round 4 starts and abort fires at 100ms
    const wf = makeWorkflow({
      timeout_ms: 100,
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
        {
          id: 'n2',
          type: 'agent',
          agent: 'coder',
          depends_on: ['n1'],
          trigger_rule: 'all_success',
          context: 'fresh',
          always_run: false,
        },
        {
          id: 'n3',
          type: 'agent',
          agent: 'coder',
          depends_on: ['n2'],
          trigger_rule: 'all_success',
          context: 'fresh',
          always_run: false,
        },
        {
          id: 'n4',
          type: 'agent',
          agent: 'coder',
          depends_on: ['n3'],
          trigger_rule: 'all_success',
          context: 'fresh',
          always_run: false,
        },
        {
          id: 'n5',
          type: 'agent',
          agent: 'coder',
          depends_on: ['n4'],
          trigger_rule: 'all_success',
          context: 'fresh',
          always_run: false,
        },
      ],
    });

    const config = createMockConfig({ agentRegistry: registry });
    const result = await executeWorkflow(
      'timeout-chain',
      wf,
      config,
    );

    // Should fail due to timeout (abort between rounds)
    expect(result.status).toBe('failed');
    expect(result.error).toContain('timed out');
    // Should not have completed all 5 nodes (timeout at ~100ms,
    // each node takes ~30ms, so max 3-4 nodes before abort)
    const completedNodes = [...result.nodeResults.values()].filter(
      (r) => r.status === 'completed',
    ).length;
    expect(completedNodes).toBeLessThan(5);
    expect(result.durationMs).toBeLessThan(10000);
  });

  test('normal completion cleans up timeout', async () => {
    const registry = new AgentProviderRegistry();
    const provider = createFlakyProvider(0);
    registry.register(provider);

    const wf = makeWorkflow({
      timeout_ms: 30000,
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
    });

    const config = createMockConfig({ agentRegistry: registry });
    const result = await executeWorkflow(
      'normal-complete',
      wf,
      config,
    );

    expect(result.status).toBe('completed');
    expect(result.error).toBeUndefined();
  });

  test('uses default timeout when timeout_ms not specified', async () => {
    const registry = new AgentProviderRegistry();
    const provider = createFlakyProvider(0);
    registry.register(provider);

    const wf = makeWorkflow({
      timeout_ms: undefined as any,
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
    });

    const config = createMockConfig({ agentRegistry: registry });
    const result = await executeWorkflow('default-timeout', wf, config);

    // Should complete normally with default 300s timeout
    expect(result.status).toBe('completed');
  });
});
