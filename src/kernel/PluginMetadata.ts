import type { AttributeHandler } from './AttributeHandler.js';
import type { Command } from './Command.js';
import type { ShapeProvider } from './ShapeProvider.js';

export type RegistrationCategory = 'shapes' | 'commands' | 'decorators' | 'attributes';

export interface PluginContributions {
  readonly shapes?: readonly string[];
  readonly commands?: readonly string[];
  readonly decorators?: readonly string[];
  readonly attributes?: readonly string[];
}

export interface PluginMetadata {
  readonly name: string;
  readonly contributes: PluginContributions;
}

/** Internal staging shape shared by the registry, host and manifest check. */
export interface PendingRegistrations {
  readonly shapes: readonly ShapeProvider[];
  readonly commands: readonly Command[];
  readonly decorators: readonly import('./TreeDecorator.js').TreeDecorator[];
  readonly attributes: readonly AttributeHandler[];
}
