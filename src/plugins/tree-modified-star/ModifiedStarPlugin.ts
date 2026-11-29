import type { Plugin, PluginContext, PluginMetadata } from '../../kernel/api.js';
import { ModifiedStarDecorator } from './ModifiedStarDecorator.js';

export class ModifiedStarPlugin implements Plugin {
  static readonly metadata: PluginMetadata = {
    name: '@svgframe/plugin-tree-modified-star',
    contributes: { decorators: ['modified-star'] },
  };
  activate(context: PluginContext): void {
    context.registerDecorator(new ModifiedStarDecorator(context.services.events));
  }
}
