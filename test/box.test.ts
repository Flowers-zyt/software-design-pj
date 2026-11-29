import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BoxShapePlugin } from '../src/plugins/shape-box/BoxShapePlugin.js';
import { StatsCommandPlugin } from '../src/plugins/command-stats/StatsCommandPlugin.js';
import { SvgDocument } from '../src/domain/SvgDocument.js';
import { TestEnvironment } from './TestEnvironment.js';

const boxEnv = (): TestEnvironment => new TestEnvironment({ plugins: [new BoxShapePlugin(), new StatsCommandPlugin()] });

test('the box plugin registers shape, attribute and decorator without any other plugin', () => {
  const env = new TestEnvironment({ includeBuiltin: false, plugins: [new BoxShapePlugin()] });
  assert.deepEqual(env.registry.shapes.map(shape => shape.type), ['box']);
  assert.equal(env.registry.commands.length, 0);
  const box = env.registry.createShape('box', 'n1', ['10', '20', '100', '50', '独立']);
  assert.equal(box.type, 'box');
  const handler = env.registry.attributeHandlerFor(box, 'fill');
  assert.ok(handler);
  const document = new SvgDocument();
  document.add(box);
  assert.equal(handler.apply({ document, shape: box, attr: 'fill', value: '#123456' }), 'box#n1 fill propagated to n1-rect');
  assert.equal((box.children[0]!).attributes().fill, '#123456');
  const decorator = env.registry.decorators[0]!;
  assert.equal(decorator.name, 'box-type-label');
  assert.deepEqual(decorator.decorate({ kind: 'shape', shape: box, depth: 0 }, { editor: env.editor, document }), ['(box)']);
});

test('create box builds the documented composite and a single creation message', () => {
  const env = boxEnv();
  env.cli.execute('init');
  assert.deepEqual(env.cli.execute('create box n1 120 100 160 60 "开始"'), [
    'box#n1 created (g#n1 + rect#n1-rect + text#n1-label)',
  ]);
  const box = env.editor.document.find('n1');
  assert.deepEqual(box.children.map(child => child.id), ['n1-rect', 'n1-label']);
  assert.equal(box.type, 'box');
  assert.equal(env.editor.document.find('n1-rect').type, 'rect');
  assert.equal(env.editor.document.find('n1-rect').attributes().fill, '#4a90d9');
  assert.equal(env.editor.document.find('n1-label').type, 'text');
  assert.equal(env.editor.document.find('n1-label').text, '开始');
  assert.deepEqual(env.editor.document.find('n1-label').geometry(), { x: '140', y: '135' });
  assert.deepEqual(env.cli.execute('tree'), [
    'svg (800x600)',
    '└── g#n1 (box)',
    '    ├── rect#n1-rect x=120 y=100 w=160 h=60 fill=#4a90d9',
    '    └── text#n1-label (140,135) "开始"',
  ]);
  assert.deepEqual(env.cli.execute('tree n1'), [
    'g#n1 (box)',
    '├── rect#n1-rect x=120 y=100 w=160 h=60 fill=#4a90d9',
    '└── text#n1-label (140,135) "开始"',
  ]);
});

test('box uses container move/scale semantics and each command is one undo unit', () => {
  const env = boxEnv();
  const cli = env.cli;
  cli.execute('init'); cli.execute('create box n1 100 100 200 100 "数据"');
  assert.deepEqual(cli.execute('move n1 10 20'), ['box#n1 moved by (10,20)']);
  assert.deepEqual(env.editor.document.find('n1-rect').geometry(), { x: '110', y: '120', width: '200', height: '100' });
  assert.deepEqual(env.editor.document.find('n1-label').geometry(), { x: '130', y: '155' });
  assert.match(cli.execute('undo')[0]!, /^undone: box#n1 moved/);
  assert.deepEqual(env.editor.document.find('n1-rect').geometry(), { x: '100', y: '100', width: '200', height: '100' });
  assert.match(cli.execute('redo')[0]!, /^redone: box#n1 moved/);
  assert.deepEqual(env.editor.document.find('n1-rect').geometry(), { x: '110', y: '120', width: '200', height: '100' });

  assert.deepEqual(cli.execute('scale n1 2'), ['box#n1 scaled by 2']);
  assert.deepEqual(env.editor.document.find('n1-rect').geometry(), { x: '220', y: '240', width: '400', height: '200' });
  assert.deepEqual(env.editor.document.find('n1-label').geometry(), { x: '260', y: '310' });
  cli.execute('undo');
  assert.deepEqual(env.editor.document.find('n1-rect').geometry(), { x: '110', y: '120', width: '200', height: '100' });
});

test('box fill and label handlers modify internal parts with one undo per set', () => {
  const env = boxEnv();
  const cli = env.cli;
  cli.execute('init'); cli.execute('create box n1 120 100 160 60 "开始"');
  assert.deepEqual(cli.execute('set n1 fill #f5a623'), ['box#n1 fill propagated to n1-rect']);
  assert.equal(env.editor.document.find('n1-rect').attributes().fill, '#f5a623');
  assert.equal(env.editor.document.find('n1').attributes().fill, undefined);
  assert.match(cli.execute('undo')[0]!, /^undone: box#n1 fill propagated/);
  assert.equal(env.editor.document.find('n1-rect').attributes().fill, '#4a90d9');
  assert.match(cli.execute('redo')[0]!, /^redone: box#n1 fill propagated/);
  assert.equal(env.editor.document.find('n1-rect').attributes().fill, '#f5a623');

  assert.deepEqual(cli.execute('set n1 label "处理数据 v2"'), ['box#n1 label updated: "处理数据 v2"']);
  assert.equal(env.editor.document.find('n1-label').text, '处理数据 v2');
  assert.match(cli.execute('undo')[0]!, /^undone: box#n1 label updated/);
  assert.equal(env.editor.document.find('n1-label').text, '开始');
  // The fill edit is a separate history entry and stays applied.
  assert.equal(env.editor.document.find('n1-rect').attributes().fill, '#f5a623');
});

test('box supports nesting, grouping and stats counts its internal leaves', () => {
  const env = boxEnv();
  const cli = env.cli;
  cli.execute('init');
  cli.execute('create g outer');
  cli.execute('create box n1 0 0 100 50 "A" in outer');
  cli.execute('create box n2 0 60 100 50 "B" in n1');
  assert.deepEqual(cli.execute('stats'), ['rect: 2  text: 2  (total 4, containers 3)']);
  assert.deepEqual(env.editor.document.find('n1').children.map(child => child.id), ['n1-rect', 'n1-label', 'n2']);
  assert.deepEqual(cli.execute('tree'), [
    'svg (800x600)',
    '└── g#outer',
    '    └── g#n1 (box)',
    '        ├── rect#n1-rect x=0 y=0 w=100 h=50 fill=#4a90d9',
    '        ├── text#n1-label (20,35) "A"',
    '        └── g#n2 (box)',
    '            ├── rect#n2-rect x=0 y=60 w=100 h=50 fill=#4a90d9',
    '            └── text#n2-label (20,95) "B"',
  ]);
  cli.execute('create line l 0 0 10 10');
  cli.execute('group cluster n1 l');
  assert.equal(env.editor.document.find('cluster').children.length, 2);
  assert.deepEqual(cli.execute('stats'), ['rect: 2  text: 2  line: 1  (total 5, containers 4)']);
});

test('box protects required children and refuses ungroup while allowing extra nested content', () => {
  const env = boxEnv();
  const cli = env.cli;
  cli.execute('init'); cli.execute('create g scene'); cli.execute('create box n1 0 0 10 10 "A" in scene');
  cli.execute('create g other');
  assert.deepEqual(cli.execute('ungroup n1'), ['error: cannot ungroup composite shape: n1']);
  assert.deepEqual(cli.execute('delete n1-rect'), ['error: cannot remove required child of box#n1: n1-rect']);
  assert.deepEqual(cli.execute('delete n1-label'), ['error: cannot remove required child of box#n1: n1-label']);
  assert.deepEqual(cli.execute('addto other n1-rect'), ['error: cannot remove required child of box#n1: n1-rect']);
  assert.deepEqual(cli.execute('create g extra in n1'), ['g#extra created in g#n1']);
  assert.deepEqual(cli.execute('delete extra'), ['g#extra deleted']);
  assert.deepEqual(cli.execute('delete n1'), ['box#n1 deleted']);
  assert.equal(env.editor.document.has('n1-rect'), false);
  assert.equal(env.editor.document.has('n1-label'), false);
});

test('box creation is atomic when any derived child id already exists', () => {
  const env = boxEnv();
  const cli = env.cli;
  cli.execute('init'); cli.execute('create rect n1-rect 0 0 1 1');
  const before = env.codec.encode(env.editor.document);
  assert.deepEqual(cli.execute('create box n1 10 20 30 40 "X"'), ['error: id already exists: n1-rect']);
  assert.equal(env.codec.encode(env.editor.document), before);
  assert.equal(env.editor.document.has('n1'), false);
  assert.equal(env.editor.document.has('n1-label'), false);
  assert.match(cli.execute('undo')[0]!, /^undone:/);
  assert.equal(env.editor.document.has('n1-rect'), false);

  cli.execute('create g n2');
  assert.deepEqual(cli.execute('create box n2 0 0 1 1 "Y"'), ['error: id already exists: n2']);
});

test('box serializes as g with data-kind and degrades to a plain group without its plugin', () => {
  const withPlugin = boxEnv();
  withPlugin.cli.execute('init'); withPlugin.cli.execute('create box n1 120 100 160 60 "开始"');
  const source = withPlugin.codec.encode(withPlugin.editor.document);
  assert.match(source, /<g id="n1" data-kind="box">/);
  assert.match(source, /<rect id="n1-rect"/);

  const readBack = boxEnv();
  readBack.cli.execute('init');
  readBack.files.write('box-roundtrip.svg', source);
  assert.match(readBack.cli.execute('read box-roundtrip.svg')[0]!, /^read /);
  assert.equal(readBack.editor.document.find('n1').type, 'box');
  assert.equal(readBack.cli.execute('tree')[1], '└── g#n1 (box)');

  const degraded = new TestEnvironment();
  degraded.cli.execute('init');
  degraded.files.write('box-degraded.svg', source);
  degraded.cli.execute('read box-degraded.svg');
  const group = degraded.editor.document.find('n1');
  assert.equal(group.type, 'g');
  assert.equal(group.attributes()['data-kind'], 'box');
  assert.deepEqual(degraded.cli.execute('tree'), [
    'svg (800x600)',
    '└── g#n1',
    '    ├── rect#n1-rect x=120 y=100 w=160 h=60 fill=#4a90d9',
    '    └── text#n1-label (140,135) "开始"',
  ]);
  degraded.cli.execute('create g scene'); degraded.cli.execute('addto scene n1');
  const saved = degraded.codec.encode(degraded.editor.document);
  assert.match(saved, /data-kind="box"/);
  degraded.cli.execute('ungroup n1');
  assert.equal(degraded.editor.document.has('n1'), false);
  assert.equal(degraded.editor.document.has('n1-rect'), true);
  assert.equal(degraded.editor.document.parentLabel(degraded.editor.document.find('n1-rect')), 'g#scene');
});

test('malformed box documents reject the whole read and preserve the current document', () => {
  const invalid = [
    '<svg><g id="n1" data-kind="box"><rect id="n1-rect"/></g></svg>',
    '<svg><g id="n1" data-kind="box"><rect id="n1-rect"/><circle id="n1-label"/></g></svg>',
    '<svg><g id="n1" data-kind="box"><rect id="wrong"/><text id="n1-label">x</text></g></svg>',
    '<svg><g id="n1" data-kind="box"><rect id="n1-rect"/><text id="n1-rect">x</text></g></svg>',
  ];
  for (const source of invalid) {
    const env = boxEnv();
    env.cli.execute('init'); env.cli.execute('create rect keep 0 0 1 1');
    env.files.write('bad.svg', source);
    const before = env.codec.encode(env.editor.document);
    const result = env.cli.execute('read bad.svg');
    assert.equal(result.length, 1, source);
    assert.match(result[0]!, /^error:/, source);
    assert.equal(env.codec.encode(env.editor.document), before, source);
    assert.match(env.cli.execute('undo')[0]!, /^undone:/);
    assert.equal(env.editor.document.has('keep'), false);
  }
});

test('Phase 1 box session replays with the specified messages, tree and element count', () => {
  const env = boxEnv();
  const cli = env.cli;
  assert.deepEqual(cli.execute('init 800 600'), ['canvas 800x600 created']);
  assert.deepEqual(cli.execute('create box n1 120 100 160 60 "开始"'), ['box#n1 created (g#n1 + rect#n1-rect + text#n1-label)']);
  assert.deepEqual(cli.execute('create box n2 520 100 160 60 "处理数据"'), ['box#n2 created (g#n2 + rect#n2-rect + text#n2-label)']);
  assert.deepEqual(cli.execute('create line arrow1 280 130 520 130 black'), ['line#arrow1 created']);
  assert.deepEqual(cli.execute('group flowchart n1 n2 arrow1'), ['g#flowchart created with 3 children']);
  assert.deepEqual(cli.execute('move n2 0 100'), ['box#n2 moved by (0,100)']);
  assert.match(cli.execute('undo')[0]!, /^undone: box#n2 moved/);
  assert.deepEqual(cli.execute('set n2 fill #f5a623'), ['box#n2 fill propagated to n2-rect']);
  assert.deepEqual(cli.execute('set n2 label "处理数据 v2"'), ['box#n2 label updated: "处理数据 v2"']);
  assert.match(cli.execute('undo')[0]!, /^undone: box#n2 label updated/);
  assert.deepEqual(cli.execute('tree'), [
    'svg (800x600)',
    '└── g#flowchart',
    '    ├── g#n1 (box)',
    '    │   ├── rect#n1-rect x=120 y=100 w=160 h=60 fill=#4a90d9',
    '    │   └── text#n1-label (140,135) "开始"',
    '    ├── g#n2 (box)',
    '    │   ├── rect#n2-rect x=520 y=100 w=160 h=60 fill=#f5a623',
    '    │   └── text#n2-label (540,135) "处理数据"',
    '    └── line#arrow1 (280,130) -> (520,130) stroke=black',
  ]);
  assert.deepEqual(cli.execute('save flowchart-box.svg'), ['saved to flowchart-box.svg (8 elements)']);
});
