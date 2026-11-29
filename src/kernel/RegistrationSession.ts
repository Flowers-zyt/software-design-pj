import type { AttributeHandler } from './AttributeHandler.js';
import type { Command } from './Command.js';
import type { HostServices } from './HostServices.js';
import type { PendingRegistrations } from './PluginMetadata.js';
import type { PluginContext } from './Plugin.js';
import type { ShapeProvider } from './ShapeProvider.js';
import type { TreeDecorator } from './TreeDecorator.js';

/** Collects one plugin's registrations; nothing is visible until the host commits. */
export class RegistrationSession implements PluginContext {
  private readonly shapeList: ShapeProvider[] = [];
  private readonly commandList: Command[] = [];
  private readonly decoratorList: TreeDecorator[] = [];
  private readonly attributeList: AttributeHandler[] = [];

  constructor(readonly services: HostServices) {}

  registerShape(provider: ShapeProvider): void { this.shapeList.push(provider); }
  registerCommand(command: Command): void { this.commandList.push(command); }
  registerDecorator(decorator: TreeDecorator): void { this.decoratorList.push(decorator); }
  registerAttributeHandler(handler: AttributeHandler): void { this.attributeList.push(handler); }

  pending(): PendingRegistrations {
    return {
      shapes: [...this.shapeList],
      commands: [...this.commandList],
      decorators: [...this.decoratorList],
      attributes: [...this.attributeList],
    };
  }
}
