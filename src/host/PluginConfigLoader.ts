import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, isAbsolute, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import type { Plugin } from '../kernel/Plugin.js';
import type { PluginContributions, PluginMetadata } from '../kernel/PluginMetadata.js';
import type { PluginHost } from '../kernel/PluginHost.js';

interface PluginEntry {
  readonly module: string;
  readonly enabled?: boolean;
  readonly options?: Readonly<Record<string, unknown>>;
}

interface PluginConfig {
  readonly plugins: readonly PluginEntry[];
}

interface PackageJson {
  readonly name?: string;
  readonly main?: string;
  readonly contributes?: unknown;
}

/**
 * Configuration-side loader.
 *
 * It is deliberately ignorant of concrete plugins: a module name is resolved,
 * imported, instantiated, and handed to the same `PluginHost.install` path as
 * code assembly. Every failure prints one `error:` line and loading continues.
 */
export async function loadPluginConfig(
  configPath: string,
  host: PluginHost,
  report: (line: string) => void,
): Promise<boolean> {
  const config = readConfig(configPath);
  if (!config) {
    report('error: invalid plugin config');
    return false;
  }
  const base = dirname(resolve(configPath));
  for (const entry of config.plugins) {
    if (entry.enabled === false) continue;
    const entryPath = resolveEntry(entry.module, base);
    if (!entryPath) {
      report(`error: plugin not found: ${entry.module}`);
      continue;
    }
    const packageJson = readPackage(packageRootOf(entryPath));
    const name = packageJson?.name ?? entry.module;
    let namespace: { readonly default?: unknown };
    try {
      namespace = await import(pathToFileURL(entryPath).href) as { readonly default?: unknown };
    } catch (error) {
      report(`error: plugin failed to activate: ${name} (${reason(error)})`);
      continue;
    }
    if (!('default' in namespace) || namespace.default === undefined) {
      report(`error: plugin has no default export: ${entry.module}`);
      continue;
    }
    let plugin: Plugin;
    try {
      plugin = instantiate(namespace.default, entry.options);
    } catch (error) {
      report(`error: plugin failed to activate: ${name} (${reason(error)})`);
      continue;
    }
    host.install(plugin, metadataOf(name, packageJson));
  }
  return true;
}

function readConfig(path: string): PluginConfig | undefined {
  let value: unknown;
  try {
    value = JSON.parse(readFileSync(path, 'utf8'));
  } catch {
    return undefined;
  }
  if (!isRecord(value) || !Array.isArray(value.plugins)) return undefined;
  const plugins: PluginEntry[] = [];
  for (const item of value.plugins) {
    if (!isRecord(item) || typeof item.module !== 'string' || !item.module.trim()) return undefined;
    if (item.enabled !== undefined && typeof item.enabled !== 'boolean') return undefined;
    if (item.options !== undefined && (!isRecord(item.options) || Array.isArray(item.options))) return undefined;
    plugins.push({
      module: item.module,
      ...(item.enabled === undefined ? {} : { enabled: item.enabled }),
      ...(item.options === undefined ? {} : { options: item.options as Readonly<Record<string, unknown>> }),
    });
  }
  return { plugins };
}

function resolveEntry(specifier: string, base: string): string | undefined {
  let target: string;
  if (isAbsolute(specifier)) target = specifier;
  else if (specifier.startsWith('.')) target = resolve(base, specifier);
  else {
    try { target = fileURLToPath(import.meta.resolve(specifier)); }
    catch { return undefined; }
  }
  if (!existsSync(target)) return undefined;
  if (!statSync(target).isDirectory()) return target;
  const packageJson = readPackage(target);
  const candidates = [
    packageJson?.main ? resolve(target, packageJson.main) : undefined,
    resolve(target, 'index.ts'), resolve(target, 'index.js'), resolve(target, 'index.mjs'),
  ].filter((candidate): candidate is string => candidate !== undefined);
  return candidates.find(candidate => existsSync(candidate));
}

function packageRootOf(entryPath: string): string {
  let directory = dirname(entryPath);
  for (;;) {
    if (existsSync(join(directory, 'package.json'))) return directory;
    const parent = dirname(directory);
    if (parent === directory) return dirname(entryPath);
    directory = parent;
  }
}

function readPackage(directory: string): PackageJson | undefined {
  try {
    const value: unknown = JSON.parse(readFileSync(join(directory, 'package.json'), 'utf8'));
    return isRecord(value) ? value as PackageJson : undefined;
  } catch {
    return undefined;
  }
}

function metadataOf(name: string, packageJson: PackageJson | undefined): PluginMetadata {
  return { name, contributes: contributionsOf(packageJson?.contributes) };
}

function contributionsOf(raw: unknown): PluginContributions {
  if (!isRecord(raw)) return {};
  const result: { shapes?: readonly string[]; commands?: readonly string[]; decorators?: readonly string[]; attributes?: readonly string[] } = {};
  for (const category of ['shapes', 'commands', 'decorators', 'attributes'] as const) {
    const value = raw[category];
    if (value === undefined) continue;
    if (!Array.isArray(value) || !value.every(item => typeof item === 'string')) continue;
    result[category] = value as readonly string[];
  }
  return result;
}

type PluginConstructor = new (options?: unknown) => Plugin;

function instantiate(value: unknown, options: unknown): Plugin {
  if (typeof value === 'function') return new (value as PluginConstructor)(options);
  if (isRecord(value) && typeof value.activate === 'function') return value as unknown as Plugin;
  throw new Error('default export is not a plugin class or instance');
}

function reason(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  return message.replace(/[\r\n\u2028\u2029]+/gu, ' ');
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
