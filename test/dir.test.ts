import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { DirectoryEntry, DirectoryReader } from '../src/kernel/api.js';
import { NodeDirectoryReader } from '../src/host/NodeDirectoryReader.js';
import { DirCommandPlugin } from '../src/plugins/command-dir/DirCommandPlugin.js';
import { TestEnvironment } from './TestEnvironment.js';

class FakeDirectoryReader implements DirectoryReader {
  constructor(private readonly result: readonly DirectoryEntry[] | Error) {}
  list(): readonly DirectoryEntry[] {
    if (this.result instanceof Error) throw this.result;
    return this.result;
  }
}

test('dir sorts directories before files, includes hidden entries and marks special entries', () => {
  const entries: DirectoryEntry[] = [
    { name: 'package.json', kind: 'file' },
    { name: 'plugins', kind: 'directory' },
    { name: 'demo.svg', kind: 'file' },
    { name: 'docs', kind: 'directory' },
    { name: '.env', kind: 'file' },
    { name: '.hidden-dir', kind: 'directory' },
    { name: 'link', kind: 'other' },
  ];
  const env = new TestEnvironment({ plugins: [new DirCommandPlugin()], directories: new FakeDirectoryReader(entries) });
  assert.deepEqual(env.cli.execute('dir'), [
    '[DIR]  .hidden-dir',
    '[DIR]  docs',
    '[DIR]  plugins',
    '[FILE]  .env',
    '[FILE]  demo.svg',
    '[FILE]  package.json',
    '[LINK]  link',
  ]);
});

test('dir prints the empty-directory marker and reports reader failures once', () => {
  const empty = new TestEnvironment({ plugins: [new DirCommandPlugin()], directories: new FakeDirectoryReader([]) });
  empty.cli.execute('init');
  assert.deepEqual(empty.cli.execute('dir'), ['(empty directory)']);

  const failing = new TestEnvironment({
    plugins: [new DirCommandPlugin()],
    directories: new FakeDirectoryReader(new Error('cannot read directory: C:\\fixed\\path')),
  });
  assert.deepEqual(failing.cli.execute('dir'), ['error: cannot read directory: C:\\fixed\\path']);
  // A failed listing does not stop the REPL: the next command still works.
  assert.deepEqual(failing.cli.execute('init'), ['canvas 800x600 created']);
});

test('dir works without a document and never changes document, dirty history or the IO barrier', () => {
  const env = new TestEnvironment({ plugins: [new DirCommandPlugin()], directories: new FakeDirectoryReader([]) });
  const cli = env.cli;
  assert.deepEqual(cli.execute('dir'), ['(empty directory)']);
  cli.execute('init');
  cli.execute('create rect r 0 0 1 1');
  const before = env.codec.encode(env.editor.document);
  cli.execute('dir');
  assert.equal(env.codec.encode(env.editor.document), before);
  assert.match(cli.execute('undo')[0]!, /^undone:/);
  assert.equal(env.editor.document.has('r'), false);

  cli.execute('init');
  cli.execute('dir');
  assert.deepEqual(cli.execute('undo'), ['error: undo not allowed after io command']);
});

test('dir with the real filesystem adapter renders a fixed temporary directory', () => {
  const directory = mkdtempSync(join(tmpdir(), 'svg-dir-'));
  const previous = process.cwd();
  try {
    mkdirSync(join(directory, 'docs'));
    mkdirSync(join(directory, 'plugins'));
    mkdirSync(join(directory, '.cache'));
    writeFileSync(join(directory, 'demo.svg'), '<svg/>');
    writeFileSync(join(directory, 'package.json'), '{}');
    process.chdir(directory);
    const env = new TestEnvironment({ plugins: [new DirCommandPlugin()], directories: new NodeDirectoryReader() });
    assert.deepEqual(env.cli.execute('dir'), [
      '[DIR]  .cache',
      '[DIR]  docs',
      '[DIR]  plugins',
      '[FILE]  demo.svg',
      '[FILE]  package.json',
    ]);
  } finally {
    process.chdir(previous);
    rmSync(directory, { recursive: true, force: true });
  }
});

test('the filesystem adapter reports a stable cannot-read error and never follows entries', () => {
  const directory = mkdtempSync(join(tmpdir(), 'svg-dir-error-'));
  try {
    const reader = new NodeDirectoryReader();
    rmSync(directory, { recursive: true, force: true });
    assert.throws(() => reader.list(directory), new RegExp(`cannot read directory: .+svg-dir-error-`));
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test('a symlink is displayed as a special entry without being traversed', (context) => {
  const directory = mkdtempSync(join(tmpdir(), 'svg-dir-link-'));
  const previous = process.cwd();
  try {
    writeFileSync(join(directory, 'target.txt'), 'target');
    try {
      symlinkSync(join(directory, 'target.txt'), join(directory, 'alias.txt'));
    } catch {
      context.skip('this platform does not allow creating symlinks without elevation');
      return;
    }
    process.chdir(directory);
    const env = new TestEnvironment({ plugins: [new DirCommandPlugin()], directories: new NodeDirectoryReader() });
    assert.deepEqual(env.cli.execute('dir'), ['[FILE]  target.txt', '[LINK]  alias.txt']);
  } finally {
    process.chdir(previous);
    rmSync(directory, { recursive: true, force: true });
  }
});
