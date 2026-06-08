import { describe, test, expect } from 'bun:test';
import {
  AgentProviderRegistry,
  createOpenCodeProvider,
  type AgentProviderPort,
  type AgentDescriptor,
} from '../../src/workflow/agent-adapter';

const mockAgents: AgentDescriptor[] = [
  { id: 'coder', displayName: 'Coder', description: 'Code generation agent' },
  { id: 'reviewer', displayName: 'Reviewer', description: 'Code review agent' },
  { id: 'explorer', displayName: 'Explorer', description: 'Codebase exploration' },
];

describe('Agent Adapter', () => {
  test('registers and retrieves providers', () => {
    const registry = new AgentProviderRegistry();
    const provider = createOpenCodeProvider(mockAgents, async () => ({
      success: true,
      output: 'test',
    }));

    registry.register(provider);
    expect(registry.get('opencode')).toBeDefined();
    expect(registry.listProviders()).toHaveLength(1);
  });

  test('resolves agent by ID', async () => {
    const registry = new AgentProviderRegistry();
    registry.register(
      createOpenCodeProvider(mockAgents, async () => ({
        success: true,
        output: 'test',
      })),
    );

    const resolved = await registry.resolveAgent('coder');
    expect(resolved).not.toBeNull();
    expect(resolved!.descriptor.id).toBe('coder');
    expect(resolved!.providerId).toBe('opencode');
  });

  test('resolves agent by display name (case insensitive)', async () => {
    const registry = new AgentProviderRegistry();
    registry.register(
      createOpenCodeProvider(mockAgents, async () => ({
        success: true,
        output: 'test',
      })),
    );

    const resolved = await registry.resolveAgent('CODER');
    expect(resolved).not.toBeNull();
    expect(resolved!.descriptor.id).toBe('coder');
  });

  test('returns null for unknown agent', async () => {
    const registry = new AgentProviderRegistry();
    registry.register(
      createOpenCodeProvider(mockAgents, async () => ({
        success: true,
        output: 'test',
      })),
    );

    const resolved = await registry.resolveAgent('nonexistent');
    expect(resolved).toBeNull();
  });

  test('returns null when no providers registered', async () => {
    const registry = new AgentProviderRegistry();
    const resolved = await registry.resolveAgent('coder');
    expect(resolved).toBeNull();
  });

  test('lists all agents from all providers', async () => {
    const registry = new AgentProviderRegistry();
    registry.register(
      createOpenCodeProvider(mockAgents, async () => ({
        success: true,
        output: 'test',
      })),
    );

    const agents = await registry.listAllAgents();
    expect(agents).toHaveLength(3);
    expect(agents.map((a) => a.id).sort()).toEqual([
      'coder',
      'explorer',
      'reviewer',
    ]);
  });

  test('tries multiple providers for resolution', async () => {
    const registry = new AgentProviderRegistry();

    // First provider has no agents
    registry.register(
      createOpenCodeProvider([], async () => ({
        success: true,
        output: 'test',
      })),
    );

    // Second provider has the agent
    registry.register(
      createOpenCodeProvider(mockAgents, async () => ({
        success: true,
        output: 'test',
      })),
    );

    const resolved = await registry.resolveAgent('coder');
    expect(resolved).not.toBeNull();
  });

  test('send returns structured result', async () => {
    const registry = new AgentProviderRegistry();
    registry.register(
      createOpenCodeProvider(mockAgents, async (input) => ({
        success: true,
        output: `Processed: ${input.prompt.slice(0, 20)}`,
        structuredOutput: { processed: true },
      })),
    );

    const provider = registry.get('opencode')!;
    const resolved = await provider.resolveAgent({
      agentName: 'coder',
    });

    const result = await provider.send({
      agent: resolved!,
      prompt: 'Hello world prompt',
    });

    expect(result.success).toBe(true);
    expect(result.output).toContain('Processed');
    expect(result.structuredOutput).toEqual({ processed: true });
  });

  test('unresolved agent with strict mode fails', async () => {
    // This is tested through the runtime's strict capabilities check
    // Here we just verify resolveAgent returns null for unknown agents
    const registry = new AgentProviderRegistry();
    registry.register(
      createOpenCodeProvider(mockAgents, async () => ({
        success: true,
        output: 'test',
      })),
    );

    const resolved = await registry.resolveAgent('unknown-agent');
    expect(resolved).toBeNull();
  });
});
