import { test } from 'node:test';
import assert from 'node:assert/strict';
import { explainFile, GeminiError } from './gemini.js';

function fakeClient(handler) {
  return { interactions: { create: handler } };
}

test('prompt contains the path and both link lists', async () => {
  let received;
  const client = fakeClient(async (params) => {
    received = params;
    return { output_text: '## Purpose\nExample.' };
  });

  const text = await explainFile(
    {
      path: 'src/db.js',
      code: 'export const db = {};',
      imports: ['src/config.js'],
      importedBy: ['src/index.js', 'src/routes.js'],
    },
    client,
  );

  assert.equal(text, '## Purpose\nExample.');
  assert.match(received.input, /src\/db\.js/);
  assert.match(received.input, /src\/config\.js/);
  assert.match(received.input, /src\/index\.js/);
  assert.match(received.input, /src\/routes\.js/);
  assert.ok(received.system_instruction.includes('Purpose'));
  assert.ok(received.generation_config.temperature <= 0.3);
});

test('cuts code longer than 30,000 characters and tells the model', async () => {
  let received;
  const longCode = 'a'.repeat(35_000);
  const client = fakeClient(async (params) => {
    received = params;
    return { output_text: '## Purpose\nLong file.' };
  });

  await explainFile({ path: 'src/big.js', code: longCode }, client);

  assert.match(received.input, /cut|truncated/i);
  assert.ok(received.input.includes('a'.repeat(30_000)));
  assert.equal(received.input.includes('a'.repeat(30_001)), false);
});

test('gives a friendly error on empty response', async () => {
  const client = fakeClient(async () => ({ output_text: '   ' }));

  await assert.rejects(
    explainFile({ path: 'src/a.js', code: 'export const a = 1;' }, client),
    (err) => err instanceof GeminiError && err.status === 502 && /empty|blocked/i.test(err.message),
  );
});

test('maps quota/429 errors to a friendly message', async () => {
  const client = fakeClient(async () => {
    const err = new Error('RESOURCE_EXHAUSTED');
    err.status = 429;
    throw err;
  });

  await assert.rejects(
    explainFile({ path: 'src/a.js', code: 'export const a = 1;' }, client),
    (err) =>
      err instanceof GeminiError &&
      err.status === 429 &&
      err.message === 'AI is busy, try again in a minute.',
  );
});

test('gives a friendly error when GEMINI_API_KEY is missing', async () => {
  const prev = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  try {
    await assert.rejects(
      explainFile({ path: 'src/a.js', code: 'export const a = 1;' }),
      (err) => err instanceof GeminiError && err.status === 503 && /GEMINI_API_KEY/.test(err.message),
    );
  } finally {
    if (prev !== undefined) process.env.GEMINI_API_KEY = prev;
  }
});
