import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { PluginContributions, PluginMetadata } from '../src/kernel/api.js';

interface ManifestPackage {
  readonly name: string;
  readonly main?: string;
  readonly contributes?: PluginContributions;
}

function sorted(names: readonly string[] | undefined): readonly string[] {
  return [...(names ?? [])].sort();
}

function normalized(contributions: PluginContributions | undefined): Record<string, readonly string[]> {
  return {
    shapes: sorted(contributions?.shapes),
    commands: sorted(contributions?.commands),
    decorators: sorted(contributions?.decorators),
    attributes: sorted(contributions?.attributes),
  };
}

test('every local plugin package declares exactly what its class registers', async () => {
  const directories = readdirSync('src/plugins', { withFileTypes: true })
    .filter(entry => entry.isDirectory())
    .map(entry => entry.name)
    .sort();
  assert.ok(directories.length >= 3);
  for (const directory of directories) {
    const root = resolve('src/plugins', directory);
    const manifest = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as ManifestPackage;
    assert.equal(manifest.main, 'index.ts', directory);
    const module = await import(pathToFileURL(join(root, 'index.ts')).href) as { readonly default?: { readonly metadata?: PluginMetadata } };
    const metadata = module.default?.metadata;
    assert.ok(metadata, `${directory} must expose class metadata`);
    assert.equal(metadata.name, manifest.name, directory);
    assert.deepEqual(normalized(metadata.contributes), normalized(manifest.contributes), directory);
  }
});

test('the configuration loader contains no concrete plugin import, name map or branch', () => {
  const source = readFileSync('src/host/PluginConfigLoader.ts', 'utf8');
  const directories = readdirSync('src/plugins', { withFileTypes: true })
    .filter(entry => entry.isDirectory())
    .map(entry => entry.name);
  for (const directory of directories) assert.ok(!source.includes(directory), directory);
  assert.ok(!source.includes('@svgframe/plugin-'), 'loader must not know package names');
  assert.ok(!/from\s+['"][^'"]*plugins\//u.test(source), 'loader must not import plugin modules statically');
});
