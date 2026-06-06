/**
 * Built-in agent IDs (compatible with omo-slim agent naming).
 *
 * These are the agent identifiers used in the OpenCode plugin system.
 * The IDs here match the omo-slim constants for backward compatibility.
 */

export const BUILTIN_AGENT_IDS = [
  'orchestrator',
  'explorer',
  'librarian',
  'oracle',
  'designer',
  'fixer',
  'observer',
  'council',
  'councillor',
] as const;

export type BuiltinAgentId = (typeof BUILTIN_AGENT_IDS)[number];

/** Legacy aliases for backward compatibility */
export const AGENT_ALIASES: Record<string, string> = {
  explore: 'explorer',
  'frontend-ui-ux-engineer': 'designer',
};

/**
 * Resolve a name to a known agent ID, supporting aliases.
 * Returns the canonical ID or null if not recognized.
 */
export function resolveAgentId(name: string): BuiltinAgentId | null {
  const resolved = AGENT_ALIASES[name] ?? name;
  if (BUILTIN_AGENT_IDS.includes(resolved as BuiltinAgentId)) {
    return resolved as BuiltinAgentId;
  }
  return null;
}
