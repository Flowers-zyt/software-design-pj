import type { Plugin, PluginContext, PluginMetadata } from '../../kernel/api.js';
import { DirCommand } from './DirCommand.js';

export class DirCommandPlugin implements Plugin {
  static readonly metadata: PluginMetadata = {
    name: '@svgframe/plugin-command-dir',
    contributes: { commands: ['dir'] },
  };
  activate(context: PluginContext): void { context.registerCommand(new DirCommand()); }
}
