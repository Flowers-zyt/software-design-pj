import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BoxShapePlugin } from '../src/plugins/shape-box/BoxShapePlugin.js';
import { ModifiedStarPlugin } from '../src/plugins/tree-modified-star/ModifiedStarPlugin.js';
import { TestEnvironment } from './TestEnvironment.js';

const starEnv = (): TestEnvironment => new TestEnvironment({ plugins: [new ModifiedStarPlugin()] });

test('modified-star follows the saved-content state machine through edit, save, edit and undo', () => {
  const env = starEnv();
  const cli = env.cli;
  cli.execute('init');
  assert.deepEqual(cli.execute('tree'), ['svg (800x600)']);
  cli.execute('create g scene');
  cli.execute('create rect r 1 2 3 4 red in scene');
  assert.deepEqual(cli.execute('tree'), [
    'svg (800x600) *',
    '└── g#scene *',
    '    └── rect#r x=1 y=2 w=3 h=4 fill=red *',
  ]);
  assert.deepEqual(cli.execute('tree r'), ['rect#r x=1 y=2 w=3 h=4 fill=red *']);

  assert.match(cli.execute('save scene.svg')[0]!, /^saved/);
  assert.deepEqual(cli.execute('tree'), [
    'svg (800x600)',
    '└── g#scene',
    '    └── rect#r x=1 y=2 w=3 h=4 fill=red',
  ]);

  cli.execute('move r 5 0');
  assert.deepEqual(cli.execute('tree'), [
    'svg (800x600) *',
    '└── g#scene *',
    '    └── rect#r x=6 y=2 w=3 h=4 fill=red *',
  ]);
  // Undo back to the saved content removes every star, not just the leaf.
  assert.match(cli.execute('undo')[0]!, /^undone:/);
  assert.deepEqual(cli.execute('tree'), [
    'svg (800x600)',
    '└── g#scene',
    '    └── rect#r x=1 y=2 w=3 h=4 fill=red',
  ]);
  assert.match(cli.execute('redo')[0]!, /^redone:/);
  assert.deepEqual(cli.execute('tree')[0], 'svg (800x600) *');

  cli.execute('save');
  assert.deepEqual(cli.execute('tree')[0], 'svg (800x600)');
  cli.execute('create circle c 0 0 2');
  assert.deepEqual(cli.execute('tree'), [
    'svg (800x600) *',
    '├── g#scene',
    '│   └── rect#r x=6 y=2 w=3 h=4 fill=red',
    '└── circle#c cx=0 cy=0 r=2 *',
  ]);
});

test('read and init establish fresh baselines, and tree never mutates the document', () => {
  const env = starEnv();
  const cli = env.cli;
  cli.execute('init'); cli.execute('create rect r 0 0 1 1');
  const before = env.codec.encode(env.editor.document);
  cli.execute('tree');
  assert.equal(env.codec.encode(env.editor.document), before);

  env.files.write('fresh.svg', '<svg><rect id="x" width="1" height="1"/></svg>');
  cli.execute('read fresh.svg');
  assert.deepEqual(cli.execute('tree'), ['svg (800x600)', '└── rect#x x=0 y=0 w=1 h=1']);
  cli.execute('move x 1 1');
  assert.deepEqual(cli.execute('tree')[1], '└── rect#x x=1 y=1 w=1 h=1 *');
  cli.execute('init 400 300');
  assert.deepEqual(cli.execute('tree'), ['svg (400x300)']);
});

test('decorator state belongs to the instance and does not leak between environments', () => {
  const first = starEnv();
  const second = starEnv();
  first.cli.execute('init'); first.cli.execute('create rect a 0 0 1 1');
  second.cli.execute('init'); second.cli.execute('create rect b 0 0 1 1');
  assert.deepEqual(first.cli.execute('tree')[1], '└── rect#a x=0 y=0 w=1 h=1 *');
  assert.deepEqual(second.cli.execute('tree')[1], '└── rect#b x=0 y=0 w=1 h=1 *');
  first.cli.execute('save one.svg');
  assert.deepEqual(first.cli.execute('tree'), ['svg (800x600)', '└── rect#a x=0 y=0 w=1 h=1']);
  assert.deepEqual(second.cli.execute('tree')[0], 'svg (800x600) *');
});

test('(box) and modified-star coexist in registration order on the same line', () => {
  const env = new TestEnvironment({ plugins: [new BoxShapePlugin(), new ModifiedStarPlugin()] });
  const cli = env.cli;
  cli.execute('init'); cli.execute('create box n1 0 0 100 50 "A"');
  assert.deepEqual(cli.execute('tree'), [
    'svg (800x600) *',
    '└── g#n1 (box) *',
    '    ├── rect#n1-rect x=0 y=0 w=100 h=50 fill=#4a90d9 *',
    '    └── text#n1-label (20,35) "A" *',
  ]);
  assert.equal(cli.execute('tree')[1], '└── g#n1 (box) *');
  assert.match(cli.execute('save box.svg')[0]!, /^saved/);
  assert.deepEqual(cli.execute('tree'), [
    'svg (800x600)',
    '└── g#n1 (box)',
    '    ├── rect#n1-rect x=0 y=0 w=100 h=50 fill=#4a90d9',
    '    └── text#n1-label (20,35) "A"',
  ]);
  assert.deepEqual(cli.execute('set n1 fill #f5a623'), ['box#n1 fill propagated to n1-rect']);
  assert.deepEqual(cli.execute('tree'), [
    'svg (800x600) *',
    '└── g#n1 (box) *',
    '    ├── rect#n1-rect x=0 y=0 w=100 h=50 fill=#f5a623 *',
    '    └── text#n1-label (20,35) "A"',
  ]);
  cli.execute('undo');
  assert.deepEqual(cli.execute('tree')[1], '└── g#n1 (box)');
});

test('tree without decorators is byte-for-byte the Phase 1 baseline', () => {
  const plain = new TestEnvironment();
  const decorated = new TestEnvironment({ plugins: [new ModifiedStarPlugin()] });
  for (const env of [plain, decorated]) {
    env.cli.execute('init'); env.cli.execute('create g scene');
    env.cli.execute('create rect r 1 2 3 4 red in scene');
    env.cli.execute('create circle c 5 6 7 in scene');
  }
  decorated.cli.execute('save same.svg');
  assert.deepEqual(decorated.cli.execute('tree'), plain.cli.execute('tree'));
});
