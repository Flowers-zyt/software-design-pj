import type { AttributeHandler } from './AttributeHandler.js';
import type { Command } from './Command.js';
import type { HostServices } from './HostServices.js';
import type { ShapeProvider } from './ShapeProvider.js';
import type { TreeDecorator } from './TreeDecorator.js';

/** What a plugin may do during activation; registration is staged by the host. */
export interface PluginContext {
  readonly services: HostServices;
  registerShape(provider: ShapeProvider): void;
  registerCommand(command: Command): void;
  registerDecorator(decorator: TreeDecorator): void;
  registerAttributeHandler(handler: AttributeHandler): void;
}

export interface Plugin {
  activate(context: PluginContext): void;
}
