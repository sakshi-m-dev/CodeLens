import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  baseName,
  dirName,
  fileKind,
  formatBytes,
  isSourcePath,
  languageOf,
  middleTruncate,
  countScannableFiles,
} from './fileInfo.js';

test('identifies JS/TS source files and excludes declaration files', () => {
  assert.equal(isSourcePath('src/App.jsx'), true);
  assert.equal(isSourcePath('server/index.mjs'), true);
  assert.equal(isSourcePath('src/types.ts'), true);
  assert.equal(isSourcePath('src/types.d.ts'), false);
  assert.equal(isSourcePath('README.md'), false);
});

test('maps file extensions to languages and icon kinds', () => {
  assert.equal(languageOf('src/App.jsx'), 'JSX');
  assert.equal(languageOf('src/main.ts'), 'TypeScript');
  assert.equal(languageOf('client/vercel.json'), 'JSON');
  assert.equal(languageOf('server/.env.example'), 'Env');
  assert.equal(languageOf('README.md'), 'Markdown');
  assert.equal(languageOf('unknown'), 'File');

  assert.equal(fileKind('src/App.tsx'), 'tsx');
  assert.equal(fileKind('styles.css'), 'css');
  assert.equal(fileKind('logo.png'), 'img');
  assert.equal(fileKind('Dockerfile'), 'config');
});

test('formats file names, folders, and byte sizes', () => {
  assert.equal(baseName('a/b/index.js'), 'index.js');
  assert.equal(dirName('a/b/index.js'), 'a/b');
  assert.equal(dirName('README.md'), '(root)');

  assert.equal(formatBytes(420), '420 B');
  assert.equal(formatBytes(1536), '1.5 KB');
  assert.equal(formatBytes(12_800), '13 KB');
  assert.equal(formatBytes(2_500_000), '2.4 MB');
});

test('shortens long file names in the middle keeping start and extension', () => {
  assert.equal(middleTruncate('index.js', 22), 'index.js');
  const shortened = middleTruncate('CustomerPaymentRecoveryController.tsx', 22);
  assert.equal(shortened.length, 22);
  assert.ok(shortened.includes('…'));
  assert.ok(shortened.startsWith('Customer'));
  assert.ok(shortened.endsWith('.tsx'));
});

test('counts scannable JS/TS files capped at 300 and skipping >200 KB', () => {
  const files = [
    { path: 'README.md', size: 100 },
    { path: 'src/a.js', size: 500 },
    { path: 'src/bundle.js', size: 250_000 },
    { path: 'src/b.ts', size: 1000 },
  ];
  assert.equal(countScannableFiles(files), 2);
});
