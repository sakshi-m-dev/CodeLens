import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveImport } from './resolve.js';

const files = new Set([
  'src/index.js',
  'src/routes/agent.js',
  'src/db/index.js',
  'src/ui/Card.tsx',
  'src/lib/util.ts',
  'src/exact.jsx',
]);
const at = (from, spec) => resolveImport(from, spec, files);

test('adds missing extensions', () => {
  assert.equal(at('src/index.js', './routes/agent'), 'src/routes/agent.js');
  assert.equal(at('src/index.js', './ui/Card'), 'src/ui/Card.tsx');
});

test('finds a folder index file', () => {
  assert.equal(at('src/routes/agent.js', '../db'), 'src/db/index.js');
});

test('keeps an exact match', () => {
  assert.equal(at('src/index.js', './exact.jsx'), 'src/exact.jsx');
});

test('maps ./x.js onto x.ts, the TypeScript convention', () => {
  assert.equal(at('src/index.js', './lib/util.js'), 'src/lib/util.ts');
});

test('skips npm packages, aliases and missing files', () => {
  assert.equal(at('src/index.js', 'express'), null);
  assert.equal(at('src/index.js', '@/components/Card'), null);
  assert.equal(at('src/index.js', './nothing'), null);
  assert.equal(at('src/index.js', '../../../outside'), null);
});
