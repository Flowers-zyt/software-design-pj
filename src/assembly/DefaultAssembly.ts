import type { PluginHost } from '../kernel/PluginHost.js';
import { BuiltinPlugin } from '../plugins/builtin/BuiltinPlugin.js';
import { StatsCommandPlugin } from '../plugins/command-stats/StatsCommandPlugin.js';
import { DirCommandPlugin } from '../plugins/command-dir/DirCommandPlugin.js';
import { BoxShapePlugin } from '../plugins/shape-box/BoxShapePlugin.js';

/**
 * Code assembly (mode A): the only top-level file that changes when an
 * optional plugin is added in code.
 */
export function activateDefaultPlugins(host: PluginHost, includeOptional = true): void {
  host.install(new BuiltinPlugin());
  if (!includeOptional) return;
  host.install(new StatsCommandPlugin());
  host.install(new DirCommandPlugin());
  host.install(new BoxShapePlugin());
}
