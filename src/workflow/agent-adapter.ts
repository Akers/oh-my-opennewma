/**
 * Agent adapter for host-specific execution.
 *
 * Defines the AgentProviderPort interface for resolving agent
 * names and composing prompts, keeping workflow definitions
 * portable across different host CodingAgent implementations.
 */

/** Agent provider capabilities */
export interface AgentProviderCapabilities {
  sessionResume: boolean;
  mcp: boolean;
  skills: boolean;
  namedAgents: boolean;
  toolRestrictions: boolean;
  structuredOutput: boolean;
  envInjection: boolean;
  costControl: boolean;
  sandbox: boolean;
}

/** Descriptor for an available agent */
export interface AgentDescriptor {
  /** Agent identifier */
  id: string;
  /** Human-readable name */
  displayName: string;
  /** Agent description */
  description: string;
}

/** A resolved agent ready for execution */
export interface ResolvedAgent {
  /** The agent descriptor */
  descriptor: AgentDescriptor;
  /** The provider that resolved this agent */
  providerId: string;
}

/** Input for agent name resolution */
export interface ResolveAgentInput {
  /** Agent name from the workflow node */
  agentName: string;
  /** Provider-specific options */
  options?: Record<string, unknown>;
}

/** Input for sending a prompt to an agent */
export interface AgentSendInput {
  /** The resolved agent */
  agent: ResolvedAgent;
  /** The composed prompt to send */
  prompt: string;
  /** Allowed tools (if supported) */
  allowedTools?: string[];
  /** Denied tools (if supported) */
  deniedTools?: string[];
  /** Expected output schema (if supported) */
  outputSchema?: Record<string, unknown>;
}

/** A structured node result from agent execution */
export interface StructuredNodeResult {
  /** Whether execution succeeded */
  success: boolean;
  /** Text output from the agent */
  output: string;
  /** Parsed structured output if available */
  structuredOutput?: unknown;
  /** Error message if failed */
  error?: string;
  /** Token usage if available */
  tokenUsage?: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
}

/** The unified agent provider port */
export interface AgentProviderPort {
  /** Provider identifier */
  id: string;
  /** Human-readable provider name */
  displayName: string;
  /** Provider capabilities */
  capabilities: AgentProviderCapabilities;

  /** List available agents */
  listAgents(): Promise<AgentDescriptor[]>;

  /** Resolve an agent name to a concrete agent */
  resolveAgent(input: ResolveAgentInput): Promise<ResolvedAgent | null>;

  /** Send a prompt to a resolved agent */
  send(input: AgentSendInput): Promise<StructuredNodeResult>;
}

/** Agent provider registry */
export class AgentProviderRegistry {
  private providers = new Map<string, AgentProviderPort>();

  /**
   * Register an agent provider.
   */
  register(provider: AgentProviderPort): void {
    this.providers.set(provider.id, provider);
  }

  /**
   * Get a registered provider by ID.
   */
  get(providerId: string): AgentProviderPort | undefined {
    return this.providers.get(providerId);
  }

  /**
   * List all registered providers.
   */
  listProviders(): AgentProviderPort[] {
    return [...this.providers.values()];
  }

  /**
   * Resolve an agent name across all providers.
   *
   * Tries each registered provider in registration order
   * and returns the first successful resolution.
   */
  async resolveAgent(
    agentName: string,
  ): Promise<ResolvedAgent | null> {
    for (const provider of this.providers.values()) {
      if (!provider.capabilities.namedAgents) continue;

      try {
        const resolved = await provider.resolveAgent({
          agentName,
        });
        if (resolved) return resolved;
      } catch {
        // Continue to next provider
      }
    }
    return null;
  }

  /**
   * List all agents across all providers.
   */
  async listAllAgents(): Promise<AgentDescriptor[]> {
    const agents: AgentDescriptor[] = [];
    for (const provider of this.providers.values()) {
      try {
        const list = await provider.listAgents();
        agents.push(...list);
      } catch {
        // Skip failing providers
      }
    }
    return agents;
  }
}

/** OpenCode provider default capabilities */
export const OPENCODE_CAPABILITIES: AgentProviderCapabilities = {
  sessionResume: true,
  mcp: true,
  skills: true,
  namedAgents: true,
  toolRestrictions: true,
  structuredOutput: true,
  envInjection: true,
  costControl: false,
  sandbox: false,
};

/**
 * Create a minimal OpenCode agent provider adapter.
 *
 * This is a reference implementation that delegates to the
 * OpenCode agent system. In production, the actual OpenCode
 * integration would replace or extend this.
 */
export function createOpenCodeProvider(
  agents: AgentDescriptor[],
  sendFn: (
    input: AgentSendInput,
  ) => Promise<StructuredNodeResult>,
): AgentProviderPort {
  return {
    id: 'opencode',
    displayName: 'OpenCode',
    capabilities: OPENCODE_CAPABILITIES,

    async listAgents(): Promise<AgentDescriptor[]> {
      return agents;
    },

    async resolveAgent(
      input: ResolveAgentInput,
    ): Promise<ResolvedAgent | null> {
      const agent = agents.find(
        (a) =>
          a.id === input.agentName ||
          a.displayName.toLowerCase() ===
            input.agentName.toLowerCase(),
      );
      if (!agent) return null;
      return { descriptor: agent, providerId: 'opencode' };
    },

    async send(input: AgentSendInput): Promise<StructuredNodeResult> {
      return sendFn(input);
    },
  };
}
