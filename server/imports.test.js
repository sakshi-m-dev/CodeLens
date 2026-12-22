import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findImports, isSourceFile } from './imports.js';

test('finds every way of loading a module', () => {
  const code = `
    import a from './a';
    import { b } from "../b.js";
    import './side-effect';
    export * from './c';
    export { d } from './d';
    export const local = 1;
    const e = require('./e');
    const { f } = require('express');
    const g = () => import('./lazy');
  `;
  assert.deepEqual(
    findImports(code, 'x.js').sort(),
    ['../b.js', './a', './c', './d', './e', './lazy', './side-effect', 'express'].sort(),
  );
});

test('ignores require() with a variable, and plain function calls', () => {
  assert.deepEqual(findImports('require(name); foo("./nope");', 'x.js'), []);
});

test('reads JSX and TypeScript', () => {
  assert.deepEqual(findImports('import A from "./A"; const x = <A />;', 'x.jsx'), ['./A']);
  assert.deepEqual(
    findImports('import type { T } from "./types"; const n = <number>1;', 'x.ts'),
    ['./types'],
  );
  assert.deepEqual(findImports('import B from "./B"; const y = <B<string> />;', 'x.tsx'), ['./B']);
});

test('returns null when a file cannot be parsed', () => {
  assert.equal(findImports('const = = ;', 'x.js'), null);
});

test('only treats code files as source', () => {
  assert.ok(isSourceFile('src/App.jsx'));
  assert.ok(isSourceFile('a/b.ts'));
  assert.ok(!isSourceFile('types/index.d.ts'));
  assert.ok(!isSourceFile('styles.css'));
  assert.ok(!isSourceFile('README.md'));
});
