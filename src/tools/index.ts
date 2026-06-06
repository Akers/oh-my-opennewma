/**
 * Tools module — placeholder for MVP.
 *
 * Future phases will add codegraph-based tools here.
 * The existing codemap tool from omo-slim is explicitly removed.
 */

export const TOOLS_PLACEHOLDER = 'tools-module-ready';

/**
 * Register tools with the plugin system.
 * Currently a no-op; will be wired in Phase 2+.
 */
export function registerTools(): Record<string, unknown> {
  return {};
}
