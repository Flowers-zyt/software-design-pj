import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SvgOutlineParser, SvgParseError } from '../vscode-svg-explorer/src/SvgOutlineParser.js';
import { computeLineStarts, offsetToLineCharacter } from '../vscode-svg-explorer/src/positions.js';
import { isSvgPath } from '../vscode-svg-explorer/src/paths.js';

const parser = new SvgOutlineParser();

test('outline parser keeps nested hierarchy, ids and id-less names with source offsets', () => {
  const source = [
    '<svg id="root">',
    '  <g id="flowchart">',
    '    <rect id="start" x="0"/>',
    '    <text x="1">hello</text>',
    '    <g>',
    '      <circle id="c1"/>',
    '    </g>',
    '  </g>',
    '</svg>',
  ].join('\n');
  const roots = parser.parse(source);
  assert.equal(roots.length, 1);
  const root = roots[0]!;
  assert.equal(root.name, 'svg#root');
  const flowchart = root.children[0]!;
  assert.equal(flowchart.name, 'g#flowchart');
  assert.deepEqual(flowchart.children.map(child => child.name), ['rect#start', 'text', 'g']);
  assert.equal(flowchart.children[1]!.id, undefined);
  assert.equal(flowchart.children[2]!.children[0]!.name, 'circle#c1');
  assert.equal(source.slice(root.start, root.start + 4), '<svg');
  assert.equal(source.slice(flowchart.start, flowchart.start + 2), '<g');
  assert.equal(flowchart.children[0]!.end, source.indexOf('/>', flowchart.children[0]!.start) + 2);
  const starts = computeLineStarts(source);
  assert.deepEqual(offsetToLineCharacter(flowchart.children[0]!.start, starts), { line: 2, character: 4 });
});

test('outline parser handles self-closing, comments, processing instructions and namespace prefixes', () => {
  const source = '<?xml version="1.0"?>\n<!-- comment with <fake> -->\n<s:svg xmlns:s="http://www.w3.org/2000/svg"><s:rect id="r"/></s:svg>';
  const roots = parser.parse(source);
  assert.equal(roots[0]!.name, 'svg');
  assert.equal(roots[0]!.children[0]!.name, 'rect#r');
  assert.equal(roots[0]!.children[0]!.children.length, 0);
});

test('outline parser updates when the document changes and never returns stale symbols', () => {
  const before = parser.parse('<svg><g id="a"><rect id="r1"/></g></svg>');
  const after = parser.parse('<svg><g id="a"><rect id="r1"/><text id="t1">x</text></g></svg>');
  assert.deepEqual(before[0]!.children[0]!.children.map(node => node.name), ['rect#r1']);
  assert.deepEqual(after[0]!.children[0]!.children.map(node => node.name), ['rect#r1', 'text#t1']);
});

test('incomplete or malformed XML raises a typed error so the provider can clear the outline', () => {
  const cases = [
    '<svg><g>',
    '<svg><g></svg>',
    '<svg></g></svg>',
    '<svg><!-- unfinished',
    '<svg/><svg/>',
    '<svg><rect id="x"',
  ];
  for (const source of cases) {
    assert.throws(() => parser.parse(source), SvgParseError, source);
  }
});

test('line mapping handles LF, CRLF and offsets at the end of the text', () => {
  const source = 'a\r\nbb\nccc';
  const starts = computeLineStarts(source);
  assert.deepEqual(starts, [0, 3, 6]);
  assert.deepEqual(offsetToLineCharacter(0, starts), { line: 0, character: 0 });
  assert.deepEqual(offsetToLineCharacter(3, starts), { line: 1, character: 0 });
  assert.deepEqual(offsetToLineCharacter(source.length, starts), { line: 2, character: 3 });
});

test('the file badge predicate is case-insensitive and only accepts svg files', () => {
  assert.equal(isSvgPath('C:\\work\\example.svg'), true);
  assert.equal(isSvgPath('/work/EXAMPLE.SVG'), true);
  assert.equal(isSvgPath('/work/example.svg.txt'), false);
  assert.equal(isSvgPath('/work/svg'), false);
  assert.equal(isSvgPath('/work/demo.Svg'), true);
});
