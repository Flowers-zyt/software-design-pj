import type { AttributeHandler } from './AttributeHandler.js';
import type { Command } from './Command.js';
import type { ExtensionRegistryView } from './ExtensionRegistryView.js';
import type { PendingRegistrations } from './PluginMetadata.js';
import type { RegistrationCategory } from './PluginMetadata.js';
import type { ShapeProvider } from './ShapeProvider.js';
import type { TreeDecorator } from './TreeDecorator.js';
import type { Shape } from '../domain/Shape.js';

/** The live extension registry. Only PluginHost may commit staged registrations. */
export class PluginRegistry implements ExtensionRegistryView {
  private readonly shapeList: ShapeProvider[] = [];
  private readonly shapeByType = new Map<string, ShapeProvider>();
  private readonly commandList: Command[] = [];
  private readonly commandByName = new Map<string, Command>();
  private readonly decoratorList: TreeDecorator[] = [];
  private readonly attributeList: AttributeHandler[] = [];
  private readonly names: Record<RegistrationCategory, Set<string>> = {
    shapes: new Set(), commands: new Set(), decorators: new Set(), attributes: new Set(),
  };

  get commands(): readonly Command[] { return [...this.commandList]; }
  get shapes(): readonly ShapeProvider[] { return [...this.shapeList]; }
  get decorators(): readonly TreeDecorator[] { return [...this.decoratorList]; }

  command(name: string): Command | undefined { return this.commandByName.get(name); }

  createShape(type: string, id: string, params: readonly string[]): Shape {
    const provider = this.shapeByType.get(type);
    if (!provider) throw new Error(`unknown shape type: ${type} (is the plugin loaded?)`);
    return provider.create(id, params);
  }

  fromSvg(tag: string, id: string, attributes: Readonly<Record<string, string>>, text: string): Shape {
    const candidates = this.shapeList
      .map((provider, index) => ({ provider, index }))
      .filter(entry => entry.provider.matchesSvg(tag, attributes))
      .sort((left, right) => right.provider.svgPriority - left.provider.svgPriority || left.index - right.index);
    const winner = candidates[0];
    if (!winner) throw new Error(`unknown shape type: ${tag} (is the plugin loaded?)`);
    const shape = winner.provider.fromSvg(id, attributes, text);
    shape.importAttributes(attributes);
    return shape;
  }

  validateRead(shape: Shape): void {
    this.shapeByType.get(shape.type)?.validateRead?.(shape);
  }

  describeCreation(shape: Shape): string {
    const provider = this.shapeByType.get(shape.type);
    return provider?.describeCreation?.(shape) ?? `${shape.label} created`;
  }

  attributeHandlerFor(shape: Shape, attr: string): AttributeHandler | undefined {
    let winner: AttributeHandler | undefined;
    let winnerPriority = -Infinity;
    for (const handler of this.attributeList) {
      const priority = handler.priority ?? 0;
      if (priority < winnerPriority) continue;
      if (!handler.handles(shape, attr)) continue;
      if (winner === undefined || priority > winnerPriority) {
        winner = handler;
        winnerPriority = priority;
      }
    }
    return winner;
  }

  /** First duplicate name in registration order or already registered, else undefined. */
  findDuplicate(pending: PendingRegistrations): string | undefined {
    const categories: readonly [RegistrationCategory, readonly { readonly name?: string; readonly type?: string }[]][] = [
      ['shapes', pending.shapes], ['commands', pending.commands],
      ['decorators', pending.decorators], ['attributes', pending.attributes],
    ];
    for (const [category, entries] of categories) {
      const seen = new Set(this.names[category]);
      for (const entry of entries) {
        const name = category === 'shapes' ? (entry as ShapeProvider).type : (entry as { name: string }).name;
        if (seen.has(name)) return `${category}/${name}`;
        seen.add(name);
      }
    }
    return undefined;
  }

  commit(pending: PendingRegistrations): void {
    for (const provider of pending.shapes) {
      this.shapeList.push(provider);
      this.shapeByType.set(provider.type, provider);
      this.names.shapes.add(provider.type);
    }
    for (const command of pending.commands) {
      this.commandList.push(command);
      this.commandByName.set(command.name, command);
      this.names.commands.add(command.name);
    }
    for (const decorator of pending.decorators) {
      this.decoratorList.push(decorator);
      this.names.decorators.add(decorator.name);
    }
    for (const handler of pending.attributes) {
      this.attributeList.push(handler);
      this.names.attributes.add(handler.name);
    }
  }
}
