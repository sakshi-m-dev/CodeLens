import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildGraph } from './graph.js';

const repo = {
  owner: 'o',
  repo: 'r',
  branch: 'main',
  files: [
    { path: 'src/index.js', size: 100 },
    { path: 'src/db.js', size: 100 },
    { path: 'src/broken.js', size: 100 },
    { path: 'src/huge.js', size: 5_000_000 },
    { path: 'README.md', size: 100 },
  ],
};

const contents = {
  'src/index.js': "const db = require('./db'); import x from 'express'; require('./index');",
  'src/db.js': 'module.exports = {};',
  'src/broken.js': 'const = = ;',
};

const fake = async (url) => {
  const path = url.replace('https://raw.githubusercontent.com/o/r/main/', '');
  return path in contents ? new Response(contents[path]) : new Response('', { status: 404 });
};

test('links files, and counts what it could not read', async () => {
  const graph = await buildGraph(repo, fake);
  const byPath = Object.fromEntries(graph.files.map((f) => [f.path, f.imports]));

  assert.deepEqual(byPath['src/index.js'], ['src/db.js']); // no npm packages, no self link
  assert.deepEqual(byPath['src/db.js'], []);
  assert.equal('README.md' in byPath, false);
  assert.equal(graph.unreadable, 1); // broken.js
  assert.equal(graph.notRead, 1); // huge.js
});

test('survives network errors', async () => {
  const graph = await buildGraph(repo, async () => {
    throw new Error('offline');
  });
  assert.equal(graph.unreadable, 3);
  assert.ok(graph.files.every((f) => f.imports.length === 0));
});
