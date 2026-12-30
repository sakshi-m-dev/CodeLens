import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseExplanation } from './parseExplanation.js';

const sample = `## Purpose
Reads GitHub repository files and resolves imports.

## How it works
- Fetches the default branch
- Lists blobs in the tree
- Filters noisy directories

## Connections
Imports nothing local. Imported by \`server/app.js\`.

## Watch out for
Unauthenticated requests hit GitHub's 60/hr limit.
`;

test('splits markdown into the four explanation cards in order', () => {
  const sections = parseExplanation(sample);
  assert.ok(Array.isArray(sections));
  assert.equal(sections.length, 4);
  assert.deepEqual(
    sections.map((s) => s.title),
    ['Purpose', 'How it works', 'Connections', 'Watch out for'],
  );
  assert.match(sections[0].body, /Reads GitHub/);
  assert.match(sections[1].body, /- Fetches the default branch/);
  assert.match(sections[2].body, /server\/app\.js/);
  assert.match(sections[3].body, /60\/hr/);
});

test('supports heading levels 1-4 and trailing colons or bold formatting', () => {
  const md = [
    '### **Purpose:**',
    'Does a thing.',
    '# How it works',
    '- Step one',
    '#### Connections',
    'None.',
    '## Watch out for:',
    'Nothing special.',
  ].join('\n');

  const sections = parseExplanation(md);
  assert.ok(sections);
  assert.equal(sections[0].body, 'Does a thing.');
  assert.equal(sections[3].body, 'Nothing special.');
});

test('returns null when any required heading is missing or empty', () => {
  const missing = `## Purpose\nHello.\n## How it works\n- One\n## Connections\nNone.`;
  assert.equal(parseExplanation(missing), null);

  const emptySection = sample.replace('Nothing special.', '').replace(
    "Unauthenticated requests hit GitHub's 60/hr limit.",
    '   ',
  );
  assert.equal(parseExplanation(emptySection), null);
  assert.equal(parseExplanation(''), null);
});
