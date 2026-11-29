import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const MAIN = resolve('src/main.ts');
const LOADER = pathToFileURL(resolve('node_modules/tsx/dist/loader.mjs')).href;
const CONFIG = resolve('plugins.config.json');
const BASELINE_CONFIG = resolve('plugins.baseline.json');

function run(source: string, cwd: string, extra: readonly string[] = []): { status: number | null; stdout: string; stderr: string } {
  const result = spawnSync(process.execPath, ['--import', LOADER, MAIN, ...extra], {
    cwd, input: source, encoding: 'utf8', timeout: 20000,
  });
  return { status: result.status, stdout: result.stdout, stderr: result.stderr };
}

function fixedDirectory(): string {
  const directory = mkdtempSync(join(tmpdir(), 'svg-assembly-'));
  mkdirSync(join(directory, 'docs'));
  mkdirSync(join(directory, 'plugins'));
  writeFileSync(join(directory, 'demo.svg'), '<svg/>');
  writeFileSync(join(directory, 'package.json'), '{}');
  return directory;
}

test('code assembly and config assembly produce byte-identical output for the same fixed directory', () => {
  const left = fixedDirectory();
  const right = fixedDirectory();
  try {
    assert.ok(MAIN && CONFIG && BASELINE_CONFIG);
    const source = [
      'init 320 240',
      'create g scene',
      'create rect r 1 2 3 4 red in scene',
      'create circle c 5 6 7 in scene',
      'stats',
      'dir',
      'help',
      '',
    ].join('\n');
    const code = run(source, left);
    const config = run(source, right, ['--config', CONFIG]);
    assert.equal(code.status, 0, code.stderr);
    assert.equal(config.status, 0, config.stderr);
    assert.equal(code.stderr, '');
    assert.equal(config.stderr, '');
    assert.equal(config.stdout, code.stdout);
    assert.match(code.stdout, /rect: 1  circle: 1  \(total 2, containers 1\)/);
    assert.match(code.stdout, /\[DIR\] {2}docs/);
  } finally {
    rmSync(left, { recursive: true, force: true });
    rmSync(right, { recursive: true, force: true });
  }
});

test('minimal code assembly and builtin-only config match the Phase 1 help exactly', () => {
  const left = fixedDirectory();
  const right = fixedDirectory();
  try {
    const source = 'help\n';
    const code = run(source, left, ['--no-optional-plugins']);
    const config = run(source, right, ['--config', BASELINE_CONFIG]);
    assert.equal(code.status, 0, code.stderr);
    assert.equal(config.status, 0, config.stderr);
    assert.equal(code.stdout, config.stdout);
    assert.ok(!code.stdout.includes('stats'));
    assert.ok(!code.stdout.includes('dir '));
    assert.match(code.stdout, /^init \[w\] \[h\]/);
    assert.match(code.stdout, /Use double quotes for spaces\./);
  } finally {
    rmSync(left, { recursive: true, force: true });
    rmSync(right, { recursive: true, force: true });
  }
});

test('an invalid config falls back to builtin capability and keeps running', () => {
  const directory = fixedDirectory();
  try {
    const configPath = join(directory, 'plugins.json');
    writeFileSync(configPath, '{"plugins": [');
    const result = run('help\ninit\nstats\n', directory, ['--config', configPath]);
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /^error: invalid plugin config/m);
    assert.match(result.stdout, /canvas 800x600 created/);
    assert.match(result.stdout, /error: unknown command: stats/);
  } finally { rmSync(directory, { recursive: true, force: true }); }
});
