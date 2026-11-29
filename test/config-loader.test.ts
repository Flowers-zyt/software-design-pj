import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadPluginConfig } from '../src/host/PluginConfigLoader.js';
import { TestEnvironment } from './TestEnvironment.js';

interface PluginFixture {
  readonly module: string;
  readonly name: string;
  readonly contributes?: Readonly<Record<string, readonly string[]>>;
  readonly source: string;
  readonly options?: Readonly<Record<string, unknown>>;
  readonly enabled?: boolean;
  readonly omitModule?: boolean;
}

function writePlugin(directory: string, fixture: PluginFixture): unknown {
  if (fixture.omitModule) return { module: fixture.module };
  const root = join(directory, fixture.module.replace(/^\.\//u, ''));
  mkdirSync(root, { recursive: true });
  writeFileSync(join(root, 'package.json'), JSON.stringify({
    name: fixture.name,
    version: '1.0.0',
    type: 'module',
    main: 'index.mjs',
    ...(fixture.contributes === undefined ? {} : { contributes: fixture.contributes }),
  }));
  writeFileSync(join(root, 'index.mjs'), fixture.source);
  return {
    ...(fixture.options === undefined ? {} : { options: fixture.options }),
    ...(fixture.enabled === undefined ? {} : { enabled: fixture.enabled }),
    module: fixture.module,
  };
}

async function load(directory: string, fixtures: readonly PluginFixture[], env: TestEnvironment): Promise<string[]> {
  const lines: string[] = [];
  writeFileSync(join(directory, 'plugins.json'), JSON.stringify({ plugins: fixtures.map(fixture => writePlugin(directory, fixture)) }));
  await loadPluginConfig(join(directory, 'plugins.json'), env.host, line => lines.push(line));
  return lines;
}

test('missing modules, missing default exports and evaluation failures use the specified reports', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'svg-loader-'));
  try {
    const env = new TestEnvironment();
    const lines = await load(directory, [
      { module: './missing', name: '@tmp/missing', source: 'export default class {}', omitModule: true },
      { module: './no-default', name: '@tmp/no-default', source: 'export const nope = 1;' },
      { module: './eval-failure', name: '@tmp/eval', source: "throw new Error('import failed');" },
    ], env);
    assert.deepEqual(lines, [
      'error: plugin not found: ./missing',
      'error: plugin has no default export: ./no-default',
      'error: plugin failed to activate: @tmp/eval (import failed)',
    ]);
    assert.equal(env.messages.length, 0);
  } finally { rmSync(directory, { recursive: true, force: true }); }
});

test('manifest mismatch, activation throw, duplicates and rollback all continue loading', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'svg-loader-'));
  try {
    const env = new TestEnvironment();
    const lines = await load(directory, [
      {
        module: './mismatch', name: '@tmp/mismatch', contributes: { commands: ['declared'] },
        source: `export default class {
          activate(ctx) { ctx.registerCommand({ name: 'actual', help: () => [], execute: () => ['actual'] }); }
        }`,
      },
      {
        module: './throws', name: '@tmp/throws', contributes: { commands: ['partial'] },
        source: `export default class {
          activate(ctx) {
            ctx.registerCommand({ name: 'partial', help: () => [], execute: () => [] });
            throw new Error('activation exploded');
          }
        }`,
      },
      {
        module: './duplicate', name: '@tmp/duplicate', contributes: { commands: ['init'] },
        source: `export default class {
          activate(ctx) { ctx.registerCommand({ name: 'init', help: () => [], execute: () => [] }); }
        }`,
      },
      {
        module: './rollback', name: '@tmp/rollback', contributes: { shapes: ['temp'] },
        source: `export default class {
          activate(ctx) {
            ctx.registerShape({ type: 'temp', helpLine: 'create temp', svgPriority: 0,
              matchesSvg: () => false, create: () => null, fromSvg: () => null });
            throw new Error('rollback please');
          }
        }`,
      },
    ], env);
    assert.deepEqual(lines, []);
    assert.deepEqual(env.messages, [
      'error: plugin manifest mismatch: @tmp/mismatch (declared: shapes=[] commands=[declared] decorators=[] attributes=[]; registered: shapes=[] commands=[actual] decorators=[] attributes=[])',
      'error: plugin failed to activate: @tmp/throws (activation exploded)',
      'error: duplicate registration: commands/init',
      'error: plugin failed to activate: @tmp/rollback (rollback please)',
    ]);
    assert.equal(env.registry.command('actual'), undefined);
    assert.equal(env.registry.command('partial'), undefined);
    assert.equal(env.registry.commands.filter(command => command.name === 'init').length, 1);
    assert.equal(env.registry.shapes.some(shape => shape.type === 'temp'), false);
    // The already-installed builtin plugin still works after all failures.
    assert.deepEqual(env.cli.execute('init'), ['canvas 800x600 created']);
  } finally { rmSync(directory, { recursive: true, force: true }); }
});

test('enabled:false skips a module and options are passed to the plugin constructor', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'svg-loader-'));
  try {
    const env = new TestEnvironment();
    const lines = await load(directory, [
      { module: './absent', name: '@tmp/absent', source: 'export default class {}', enabled: false },
      {
        module: './options', name: '@tmp/options', contributes: { commands: ['option'] }, options: { value: 'configured' },
        source: `export default class {
          constructor(options) { this.value = options.value; }
          activate(ctx) { ctx.registerCommand({ name: 'option', help: () => [], execute: () => [this.value] }); }
        }`,
      },
    ], env);
    assert.deepEqual(lines, []);
    assert.deepEqual(env.messages, []);
    assert.deepEqual(env.cli.execute('option'), ['configured']);
  } finally { rmSync(directory, { recursive: true, force: true }); }
});

test('invalid configuration reports one error, keeps default behaviour and loads nothing', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'svg-loader-'));
  try {
    for (const source of ['{', '{}', '{"plugins":{}}', '{"plugins":[{"module":1}]}', '{"plugins":[{"module":"x","enabled":"yes"}]}']) {
      writeFileSync(join(directory, 'plugins.json'), source);
      const env = new TestEnvironment();
      const lines: string[] = [];
      const ok = await loadPluginConfig(join(directory, 'plugins.json'), env.host, line => lines.push(line));
      assert.equal(ok, false, source);
      assert.deepEqual(lines, ['error: invalid plugin config'], source);
      assert.deepEqual(env.cli.execute('init'), ['canvas 800x600 created']);
    }
    const env = new TestEnvironment();
    const lines: string[] = [];
    assert.equal(await loadPluginConfig(join(directory, 'absent.json'), env.host, line => lines.push(line)), false);
    assert.deepEqual(lines, ['error: invalid plugin config']);
  } finally { rmSync(directory, { recursive: true, force: true }); }
});
