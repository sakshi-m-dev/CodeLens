import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildModel, relatedTo } from './graphModel.js';

const model = buildModel([
  { path: 'a.js', imports: ['b.js', 'c.js'] },
  { path: 'b.js', imports: ['c.js'] },
  { path: 'c.js', imports: [] },
  { path: 'lonely.js', imports: [] },
]);

test('builds one edge per import', () => {
  assert.equal(model.edges.length, 3);
  assert.deepEqual(model.importedBy['c.js'], ['a.js', 'b.js']);
  assert.deepEqual(model.importsOf['a.js'], ['b.js', 'c.js']);
});

test('knows which files have no connections', () => {
  assert.ok(model.connected.has('a.js'));
  assert.ok(!model.connected.has('lonely.js'));
});

test('finds the neighbours of a file', () => {
  assert.deepEqual([...relatedTo(model, 'b.js')].sort(), ['a.js', 'b.js', 'c.js']);
  assert.deepEqual([...relatedTo(model, 'lonely.js')], ['lonely.js']);
});
