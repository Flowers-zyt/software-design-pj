import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isSvgPath } from '../src/paths';

test('isSvgPath accepts .svg paths case-insensitively', () => {
  const accepted = [
    'example.svg',
    'EXAMPLE.SVG',
    'C:\\work\\flow.Svg',
    '/home/user/icon.svg',
    'nested/dir/logo.svg',
    '.svg',
  ];

  for (const path of accepted) {
    assert.equal(isSvgPath(path), true, path);
  }
});

test('isSvgPath rejects paths that are not exactly .svg files', () => {
  const rejected = [
    '',
    'svg',
    'example.png',
    'example.svg.txt',
    'example.svgx',
    'example.svg/child',
    'example.svg/',
    'example.svg ',
    'example.svg?raw=1',
  ];

  for (const path of rejected) {
    assert.equal(isSvgPath(path), false, path);
  }
});
