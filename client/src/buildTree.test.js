import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildTree } from './buildTree.js';

test('nests files inside their folders', () => {
  const tree = buildTree([
    { path: 'README.md' },
    { path: 'src/App.jsx' },
    { path: 'src/lib/a.js' },
  ]);
  assert.equal(tree.files[0].name, 'README.md');
  assert.equal(tree.folders.get('src').files[0].name, 'App.jsx');
  assert.equal(tree.folders.get('src').folders.get('lib').files[0].path, 'src/lib/a.js');
});
