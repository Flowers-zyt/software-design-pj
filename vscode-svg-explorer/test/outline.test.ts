import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  SvgOutlineParser,
  SvgParseError,
  type OutlineNode,
} from '../src/SvgOutlineParser';
import { computeLineStarts, offsetToLineCharacter } from '../src/positions';

const parser = new SvgOutlineParser();

function names(nodes: readonly OutlineNode[]): string[] {
  const result: string[] = [];
  const visit = (list: readonly OutlineNode[]): void => {
    for (const node of list) {
      result.push(node.name);
      visit(node.children);
    }
  };
  visit(nodes);
  return result;
}

function firstRoot(source: string): OutlineNode {
  const roots = parser.parse(source);
  assert.equal(roots.length, 1, 'expected exactly one top-level element');
  return roots[0]!;
}

function parseError(source: string): SvgParseError {
  try {
    parser.parse(source);
  } catch (error) {
    if (error instanceof SvgParseError) {
      return error;
    }
    throw error;
  }
  assert.fail(`Expected parsing to fail for: ${JSON.stringify(source)}`);
}

/** Mirrors what SvgOutlineProvider does when the parser throws. */
function outlineOrEmpty(source: string): readonly OutlineNode[] {
  try {
    return parser.parse(source);
  } catch {
    return [];
  }
}

test('parses nested containers and leaves into a hierarchy', () => {
  const source = [
    '<svg id="root">',
    '  <g id="flowchart">',
    '    <g id="start">',
    '      <rect id="start-box"/>',
    '    </g>',
    '    <text>Hello</text>',
    '  </g>',
    '</svg>',
  ].join('\n');

  const root = firstRoot(source);
  assert.equal(root.name, 'svg#root');
  assert.equal(root.tag, 'svg');
  assert.equal(root.id, 'root');

  const flowchart = root.children[0]!;
  assert.equal(flowchart.name, 'g#flowchart');
  assert.equal(flowchart.children.length, 2);

  const start = flowchart.children[0]!;
  assert.equal(start.name, 'g#start');
  assert.equal(start.children.length, 1);
  assert.equal(start.children[0]!.name, 'rect#start-box');
  assert.equal(start.children[0]!.children.length, 0);

  assert.equal(flowchart.children[1]!.name, 'text');
  assert.deepEqual(names(parser.parse(source)), [
    'svg#root',
    'g#flowchart',
    'g#start',
    'rect#start-box',
    'text',
  ]);
});

test('elements without an id are labelled with the tag only', () => {
  const root = firstRoot('<svg><g><rect x="1"/></g><text>Hi</text></svg>');

  assert.equal(root.name, 'svg');
  assert.equal(root.id, undefined);
  assert.equal('id' in root, false);

  const group = root.children[0]!;
  assert.equal(group.name, 'g');
  assert.equal(group.children[0]!.name, 'rect');
  assert.equal('id' in group.children[0]!, false);

  assert.equal(root.children[1]!.name, 'text');
  assert.equal(root.children[1]!.children.length, 0);
});

test('parses id attributes with double, single and unquoted values', () => {
  const source =
    '<svg:svg xmlns:svg="http://www.w3.org/2000/svg" id = "root">' +
    '<svg:g id="double"><svg:rect x="1" id="after-x" /></svg:g>' +
    "<svg:circle id='single'/>" +
    '<svg:path id=bare/>' +
    '<svg:line data-id="not-an-id"/>' +
    '<svg:line data-note="prefix id=wrong" id="right"/>' +
    '</svg:svg>';

  const root = firstRoot(source);
  assert.equal(root.tag, 'svg');
  assert.equal(root.name, 'svg#root');

  const group = root.children[0]!;
  assert.equal(group.tag, 'g');
  assert.equal(group.name, 'g#double');
  assert.equal(group.children[0]!.tag, 'rect');
  assert.equal(group.children[0]!.name, 'rect#after-x');

  assert.equal(root.children[1]!.name, 'circle#single');
  assert.equal(root.children[2]!.name, 'path#bare');

  // A different attribute whose name merely contains "id" is not the id.
  assert.equal(root.children[3]!.name, 'line');
  assert.equal('id' in root.children[3]!, false);

  // Text that looks like an id attribute inside another quoted value is ignored.
  assert.equal(root.children[4]!.name, 'line#right');
});

test('records start/end offsets and maps the start offset to its line', () => {
  const source =
    '<svg>\r\n' +
    '  <g id="layer">\r\n' +
    '    <rect id="start" x="1"/>\r\n' +
    '  </g>\r\n' +
    '</svg>';

  const root = firstRoot(source);
  const layer = root.children[0]!;
  const rect = layer.children[0]!;

  const rectOffset = source.indexOf('<rect');
  assert.equal(rect.start, rectOffset);
  assert.equal(source.slice(rect.start, rect.start + 1), '<');
  assert.equal(rect.end, source.indexOf('/>', rectOffset) + 2);
  assert.equal(source[rect.end - 1], '>');
  assert.equal(rect.end - rect.start, '<rect id="start" x="1"/>'.length);

  const lineStarts = computeLineStarts(source);
  assert.deepEqual(offsetToLineCharacter(rect.start, lineStarts), {
    line: 2,
    character: 4,
  });
  const endPosition = offsetToLineCharacter(rect.end, lineStarts);
  assert.equal(endPosition.line, 2);
  assert.equal(endPosition.character, rect.end - lineStarts[2]!);

  // Selection offset (the opening '<') is therefore on line 3 in 1-based UI.
  assert.equal(offsetToLineCharacter(rect.start, lineStarts).line + 1, 3);
});

test('handles self-closing elements', () => {
  const source = '<svg><rect id="solo" /></svg>';
  const root = firstRoot(source);
  const rect = root.children[0]!;

  assert.equal(rect.name, 'rect#solo');
  assert.equal(rect.start, source.indexOf('<rect'));
  assert.equal(rect.end, source.indexOf('/>') + 2);
  assert.equal(source.slice(rect.start, rect.end), '<rect id="solo" />');
  assert.deepEqual(rect.children, []);
  assert.equal(root.end, source.length);
});

test('reparsing after an edit reflects the new document contents', () => {
  const before = parser.parse(
    '<svg id="root"><g id="layer"><rect id="old"/></g></svg>',
  );
  const after = parser.parse(
    '<svg id="root"><g id="layer"><rect id="new"/><circle id="added"/></g></svg>',
  );

  assert.deepEqual(names(before), ['svg#root', 'g#layer', 'rect#old']);
  assert.deepEqual(names(after), [
    'svg#root',
    'g#layer',
    'rect#new',
    'circle#added',
  ]);
  assert.equal(after[0]!.children[0]!.children.length, 2);
});

test('skips comments, processing instructions, DOCTYPE and CDATA', () => {
  const source = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<!DOCTYPE svg [ <!ENTITY sample "not-an-element"> ]>',
    '<!-- before root: <g id="fake"> -->',
    '<svg id="root">',
    '  <!-- inside root: <rect id="fake-rect"/> -->',
    '  <?outline skip?>',
    '  <g id="real">',
    '    <![CDATA[<circle id="fake-circle"/>]]>',
    '    <rect id="r"/>',
    '  </g>',
    '</svg>',
  ].join('\n');

  assert.deepEqual(names(parser.parse(source)), [
    'svg#root',
    'g#real',
    'rect#r',
  ]);
});

test('empty or comment-only documents produce an empty outline', () => {
  assert.deepEqual(parser.parse(''), []);
  assert.deepEqual(parser.parse('  \n<!-- just a comment -->\n'), []);
});

test('incomplete or malformed XML throws clear SvgParseError messages', () => {
  const cases: Array<[source: string, expected: RegExp]> = [
    ['<svg><g>', /Unclosed element <g> at offset 5/],
    [
      '<svg><g></svg>',
      /Mismatched closing tag <\/svg> at offset 8; expected <\/g>/,
    ],
    ['<svg><!-- oops</svg>', /Unterminated comment at offset 5/],
    ['<svg/><g/>', /Multiple top-level elements at offset 6/],
    ['</svg>', /Unexpected closing tag <\/svg> at offset 0/],
    ['<svg', /Unterminated start tag <svg> at offset 0/],
    ['<svg><![CDATA[oops</svg>', /Unterminated CDATA section at offset 5/],
    ['<?xml version="1.0"', /Unterminated processing instruction at offset 0/],
  ];

  for (const [source, expected] of cases) {
    const error = parseError(source);
    assert.ok(error instanceof SvgParseError, source);
    assert.equal(typeof error.offset, 'number', source);
    assert.match(error.message, expected, source);
  }
});

test('a parse failure clears the outline instead of returning partial symbols', () => {
  assert.deepEqual(outlineOrEmpty('<svg><g>'), []);

  // The same parser recovers as soon as the document becomes well-formed.
  assert.deepEqual(names(outlineOrEmpty('<svg><g></g></svg>')), [
    'svg',
    'g',
  ]);
});

test('line-start conversion handles LF, CRLF and lone CR', () => {
  assert.deepEqual(computeLineStarts('a\nb\rc\r\nd'), [0, 2, 4, 7]);
  assert.deepEqual(computeLineStarts('a\r\nb'), [0, 3]);
  assert.deepEqual(offsetToLineCharacter(0, computeLineStarts('a\r\nb')), {
    line: 0,
    character: 0,
  });
  assert.deepEqual(offsetToLineCharacter(5, computeLineStarts('a\r\nb')), {
    line: 1,
    character: 2,
  });
});
