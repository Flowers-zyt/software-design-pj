import type { Plugin, PluginContext, PluginMetadata } from '../../kernel/api.js';
import { BoxShapeProvider } from './BoxShapeProvider.js';
import { BoxAttributeHandler } from './BoxAttributeHandler.js';
import { BoxTypeDecorator } from './BoxTypeDecorator.js';

export class BoxShapePlugin implements Plugin {
  static readonly metadata: PluginMetadata = {
    name: '@svgframe/plugin-shape-box',
    contributes: { shapes: ['box'], attributes: ['box-attributes'], decorators: ['box-type-label'] },
  };

  activate(context: PluginContext): void {
    context.registerShape(new BoxShapeProvider());
    context.registerAttributeHandler(new BoxAttributeHandler());
    context.registerDecorator(new BoxTypeDecorator());
  }
}
