import type { Hooks, Plugin, PluginInput } from '@opencode-ai/plugin';

/**
 * oh-my-opennewma MVP plugin entry point.
 *
 * This is a minimal bootstrap that registers the plugin with OpenCode.
 * Agent registration, run tracking, and codegraph checks will be wired
 * in through subsequent phases.
 */
const OhMyOpenNewma: Plugin = async (
  input: PluginInput,
  _options?: Record<string, unknown>,
): Promise<Hooks> => {
  input.client.app
    .log({
      body: {
        service: 'oh-my-opennewma',
        level: 'info',
        message: 'oh-my-opennewma v0.1.0-mvp initialized',
      },
    })
    .catch(() => {
      // Log is best-effort
    });

  return {
    dispose: async () => {
      // Cleanup will be wired in future phases
    },
  };
};

export default OhMyOpenNewma;
