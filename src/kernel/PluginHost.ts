import type { PendingRegistrations, PluginContributions, PluginMetadata, RegistrationCategory } from './PluginMetadata.js';
import type { HostServices } from './HostServices.js';
import type { Plugin } from './Plugin.js';
import { PluginRegistry } from './PluginRegistry.js';
import { RegistrationSession } from './RegistrationSession.js';

const CATEGORIES: readonly RegistrationCategory[] = ['shapes', 'commands', 'decorators', 'attributes'];

/**
 * Shared installation path for code and config assembly.
 *
 * Activation is staged, then checked for duplicate names and for agreement with
 * the manifest; only a fully valid plugin is committed. Any failure leaves the
 * registry untouched and reports one `error:` line.
 */
export class PluginHost {
  constructor(
    private readonly registry: PluginRegistry,
    private readonly services: HostServices,
    private readonly report: (line: string) => void = () => undefined,
  ) {}

  install(plugin: Plugin, metadata?: PluginMetadata): boolean {
    const resolved = metadata ?? PluginHost.metadataOf(plugin);
    if (!resolved) {
      this.report(`error: plugin failed to activate: ${plugin.constructor.name} (missing plugin metadata)`);
      return false;
    }
    const session = new RegistrationSession(this.services);
    try {
      plugin.activate(session);
    } catch (error) {
      this.report(`error: plugin failed to activate: ${resolved.name} (${reason(error)})`);
      return false;
    }
    const pending = session.pending();
    const duplicate = this.registry.findDuplicate(pending);
    if (duplicate) {
      this.report(`error: duplicate registration: ${duplicate}`);
      return false;
    }
    const registered = namesOf(pending);
    if (!sameContributions(resolved.contributes, registered)) {
      this.report(`error: plugin manifest mismatch: ${resolved.name} (declared: ${formatContributions(resolved.contributes)}; registered: ${formatContributions(registered)})`);
      return false;
    }
    this.registry.commit(pending);
    return true;
  }

  private static metadataOf(plugin: Plugin): PluginMetadata | undefined {
    const constructor = plugin.constructor as { readonly metadata?: PluginMetadata };
    return constructor.metadata;
  }
}

function namesOf(pending: PendingRegistrations): PluginContributions {
  return {
    shapes: pending.shapes.map(provider => provider.type),
    commands: pending.commands.map(command => command.name),
    decorators: pending.decorators.map(decorator => decorator.name),
    attributes: pending.attributes.map(handler => handler.name),
  };
}

function sameContributions(declared: PluginContributions, registered: PluginContributions): boolean {
  return CATEGORIES.every(category => sameNames(declared[category] ?? [], registered[category] ?? []));
}

function sameNames(left: readonly string[], right: readonly string[]): boolean {
  const a = [...new Set(left)].sort();
  const b = [...new Set(right)].sort();
  return a.length === b.length && a.every((name, index) => name === b[index]);
}

function formatContributions(contributions: PluginContributions): string {
  return CATEGORIES.map(category => `${category}=[${[...(contributions[category] ?? [])].sort().join(',')}]`).join(' ');
}

function reason(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  return message.replace(/[\r\n\u2028\u2029]+/gu, ' ');
}
