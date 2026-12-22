import { test } from 'node:test';
import assert from 'node:assert/strict';
import { folderColors, folderOf, HUES } from './colors.js';

test('gives each top-level folder its own colour', () => {
  const colors = folderColors(['backend/a.js', 'backend/deep/b.js', 'frontend/a.js', 'server/x.js', 'vite.config.js']);
  assert.equal(colors.size, 4);
  assert.equal(new Set(colors.values()).size, 4);
  assert.ok(colors.has('(root)'));
});

test('is the same every time, whatever order the files come in', () => {
  const a = folderColors(['b/x.js', 'a/x.js']);
  const b = folderColors(['a/x.js', 'b/x.js']);
  assert.deepEqual([...a], [...b]);
});

test('never uses blue or green, which the arrows use', () => {
  assert.ok(HUES.every((h) => h < 100 || h > 250));
  assert.equal(folderOf('vite.config.js'), '(root)');
});
