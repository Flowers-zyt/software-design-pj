import { test } from 'node:test';
import assert from 'node:assert/strict';
import { StatsCommandPlugin } from '../src/plugins/command-stats/StatsCommandPlugin.js';
import { TestEnvironment } from './TestEnvironment.js';

test('stats counts leaves in first-appearance order and containers separately', () => {
  const env = new TestEnvironment({ plugins: [new StatsCommandPlugin()] });
  const cli = env.cli;
  cli.execute('init');
  assert.deepEqual(cli.execute('stats'), ['(total 0, containers 0)']);
  for (const line of [
    'create g scene',
    'create rect r1 0 0 10 10 in scene',
    'create circle c1 5 5 2 in scene',
    'create g inner in scene',
    'create text t1 1 2 "hello" in inner',
    'create ellipse e1 1 2 3 4 in inner',
  ]) cli.execute(line);
  assert.deepEqual(cli.execute('stats'), ['rect: 1  circle: 1  text: 1  ellipse: 1  (total 4, containers 2)']);
  cli.execute('create g empty');
  assert.deepEqual(cli.execute('stats'), ['rect: 1  circle: 1  text: 1  ellipse: 1  (total 4, containers 3)']);
  assert.deepEqual(cli.execute('init'), ['canvas 800x600 created']);
  cli.execute('create g only');
  assert.deepEqual(cli.execute('stats'), ['(total 0, containers 1)']);
});

test('stats is a read-only command: it neither mutates the document nor consumes history', () => {
  const env = new TestEnvironment({ plugins: [new StatsCommandPlugin()] });
  const cli = env.cli;
  cli.execute('init');
  cli.execute('create rect r 0 0 1 1');
  const before = env.codec.encode(env.editor.document);
  cli.execute('stats');
  assert.equal(env.codec.encode(env.editor.document), before);
  assert.match(cli.execute('undo')[0]!, /^undone:/);
  assert.equal(env.editor.document.has('r'), false);
  assert.deepEqual(cli.execute('stats'), ['(total 0, containers 0)']);
});

test('stats requires a document and is listed in help only when its plugin is loaded', () => {
  const withStats = new TestEnvironment({ plugins: [new StatsCommandPlugin()] });
  assert.deepEqual(withStats.cli.execute('stats'), ["error: no document. use 'init' or 'read' first"]);
  assert.ok(withStats.cli.execute('help').some(line => line.startsWith('stats ')));

  const withoutStats = new TestEnvironment();
  assert.deepEqual(withoutStats.cli.execute('stats'), ['error: unknown command: stats']);
  assert.ok(!withoutStats.cli.execute('help').some(line => line.startsWith('stats ')));
});
