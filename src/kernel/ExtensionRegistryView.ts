import type { Shape } from '../domain/Shape.js';
import type { AttributeHandler } from './AttributeHandler.js';
import type { Command } from './Command.js';
import type { ShapeCatalog } from './ShapeCatalog.js';
import type { ShapeProvider } from './ShapeProvider.js';
import type { TreeDecorator } from './TreeDecorator.js';

/** Read-only kernel surface available while a command runs. */
export interface ExtensionRegistryView extends ShapeCatalog {
  readonly commands: readonly Command[];
  readonly shapes: readonly ShapeProvider[];
  readonly decorators: readonly TreeDecorator[];
  command(name: string): Command | undefined;
  createShape(type: string, id: string, params: readonly string[]): Shape;
  describeCreation(shape: Shape): string;
  attributeHandlerFor(shape: Shape, attr: string): AttributeHandler | undefined;
}
