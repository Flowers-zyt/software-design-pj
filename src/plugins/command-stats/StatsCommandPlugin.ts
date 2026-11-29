import type { Plugin, PluginContext } from '../../kernel/api.js';
import type { PluginMetadata } from '../../kernel/api.js';
import { StatsCommand } from './StatsCommand.js';

export class StatsCommandPlugin implements Plugin {
  static readonly metadata: PluginMetadata = {
    name: '@svgframe/plugin-command-stats',
    contributes: { commands: ['stats'] },
  };
  activate(context: PluginContext): void { context.registerCommand(new StatsCommand()); }
}
