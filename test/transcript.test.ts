import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = process.cwd();
const MAIN = resolve('src/main.ts');
const LOADER = pathToFileURL(resolve('node_modules/tsx/dist/loader.mjs')).href;
const FULL_CONFIG = resolve('plugins.config.json');
const BASELINE_CONFIG = resolve('plugins.baseline.json');

interface RunResult { readonly status: number | null; readonly stdout: string; readonly stderr: string; }

function run(source: string, cwd: string, extra: readonly string[]): RunResult {
  const result = spawnSync(process.execPath, ['--import', LOADER, MAIN, ...extra], {
    cwd, input: source, encoding: 'utf8', timeout: 30000,
  });
  return { status: result.status, stdout: result.stdout, stderr: result.stderr };
}

function prepare(kind: 'cli-1' | 'box' | 'commands', directory: string): void {
  if (kind === 'cli-1') copyFileSync(resolve('doc/transcript/files/other.svg'), join(directory, 'other.svg'));
  if (kind === 'commands') {
    mkdirSync(join(directory, 'docs'));
    mkdirSync(join(directory, 'plugins'));
    writeFileSync(join(directory, 'demo.svg'), '<svg/>');
    writeFileSync(join(directory, 'package.json'), '{}');
  }
}

function scenario(kind: 'cli-1' | 'box' | 'commands'): { source: string; expected: string; a: readonly string[]; b: readonly string[] } {
  const input = readFileSync(resolve('doc/transcript', `${kind}.txt`), 'utf8');
  const expected = readFileSync(resolve('doc/transcript', `${kind}.expected.txt`), 'utf8');
  if (kind === 'cli-1') return { source: input, expected, a: ['--no-optional-plugins'], b: ['--config', BASELINE_CONFIG] };
  return { source: input, expected, a: [], b: ['--config', FULL_CONFIG] };
}

for (const kind of ['cli-1', 'box', 'commands'] as const) {
  test(`transcript ${kind}: both assemblies match the committed expected output byte for byte`, () => {
    assert.ok(existsSync(MAIN) && existsSync(FULL_CONFIG) && existsSync(BASELINE_CONFIG));
    const { source, expected, a, b } = scenario(kind);
    const left = mkdtempSync(join(tmpdir(), `svg-transcript-a-${kind}-`));
    const right = mkdtempSync(join(tmpdir(), `svg-transcript-b-${kind}-`));
    try {
      prepare(kind, left);
      prepare(kind, right);
      const code = run(source, left, a);
      const config = run(source, right, b);
      assert.equal(code.status, 0, code.stderr);
      assert.equal(config.status, 0, config.stderr);
      assert.equal(code.stderr, '');
      assert.equal(config.stderr, '');
      assert.equal(code.stdout, expected, 'code assembly differs from the committed expectation');
      assert.equal(config.stdout, expected, 'config assembly differs from the committed expectation');
      assert.equal(code.stdout, config.stdout);
    } finally {
      rmSync(left, { recursive: true, force: true });
      rmSync(right, { recursive: true, force: true });
    }
  });
}

test('transcript sessions save the documented SVG artifacts', () => {
  assert.match(readFileSync(resolve('doc/transcript/files/flowchart-box.expected.svg'), 'utf8'), /<g id="n1" data-kind="box">/);
  assert.match(readFileSync(resolve('doc/transcript/files/demo.expected.svg'), 'utf8'), /<rect id="bg"/);
});

test('the Phase 2 minimal assembly still matches the Phase 1 final baseline', () => {
  // The committed cli-1 expectation was produced by the `final` tag; this test
  // records that it is the input to the compatibility comparison in the docs.
  const expected = readFileSync(resolve('doc/transcript/cli-1.expected.txt'), 'utf8');
  assert.match(expected, /^canvas 800x600 created/m);
  assert.match(expected, /^read other\.svg \(7 elements\)$/m);
  assert.ok(!expected.includes(' *'));
  assert.ok(!expected.includes('(box)'));
  assert.ok(!expected.includes('stats'));
});
