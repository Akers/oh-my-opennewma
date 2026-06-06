import type { TuiPluginModule } from '@opencode-ai/plugin/tui';

/**
 * oh-my-opennewma MVP TUI entry point.
 *
 * Minimal bootstrap — full TUI sidebar rendering is deferred to Phase 2+.
 */

const tuiPlugin: TuiPluginModule & { id: string } = {
  id: 'oh-my-opennewma',
  tui: async (_api) => {
    // MVP: no sidebar rendering yet
    // Full TUI rendering will be implemented in Phase 2
  },
};

export default tuiPlugin;
