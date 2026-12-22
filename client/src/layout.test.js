import { test } from 'node:test';
import assert from 'node:assert/strict';
import { layout, NODE_H } from './layout.js';

const edge = (source, target) => ({ source, target });

test('puts importers to the left of what they import', () => {
  const pos = layout(['a', 'b', 'c'], [edge('a', 'b'), edge('b', 'c')]);
  assert.ok(pos.a.x < pos.b.x && pos.b.x < pos.c.x);
});

test('copes with circular imports', () => {
  const pos = layout(['a', 'b'], [edge('a', 'b'), edge('b', 'a')]);
  assert.ok(Number.isFinite(pos.a.x) && Number.isFinite(pos.b.y));
});

test('does not stack files on top of each other', () => {
  const paths = ['root', 'x', 'y', 'z'];
  const pos = layout(paths, [edge('root', 'x'), edge('root', 'y'), edge('root', 'z')]);
  const ys = ['x', 'y', 'z'].map((p) => pos[p].y).sort((a, b) => a - b);
  assert.ok(ys[1] - ys[0] >= NODE_H && ys[2] - ys[1] >= NODE_H);
});

test('handles an empty graph', () => {
  assert.deepEqual(layout([], []), {});
});
