import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseRepoUrl, fetchRepoFiles } from './github.js';

// A stand-in for fetch, so tests don't call GitHub
const reply = (status, body, headers = {}) =>
  new Response(JSON.stringify(body), { status, headers });

test('parses the common ways of writing a repo', () => {
  const want = { owner: 'expressjs', repo: 'cors' };
  for (const input of [
    'expressjs/cors',
    'github.com/expressjs/cors',
    'https://github.com/expressjs/cors.git',
    ' https://www.github.com/expressjs/cors/tree/master/lib ',
  ]) {
    assert.deepEqual(parseRepoUrl(input), want, input);
  }
});

test('rejects input that is not a repo', () => {
  for (const input of ['', 'cors', 'https://gitlab.com/a/b', 'a/..', undefined]) {
    assert.equal(parseRepoUrl(input), null, String(input));
  }
});

test('returns files only and skips noisy folders', async () => {
  const fake = async (url) =>
    url.includes('/git/trees/')
      ? reply(200, {
          truncated: false,
          tree: [
            { path: 'lib', type: 'tree' },
            { path: 'lib/index.js', type: 'blob', size: 10 },
            { path: 'node_modules/x/a.js', type: 'blob', size: 5 },
          ],
        })
      : reply(200, { default_branch: 'master' });

  const result = await fetchRepoFiles({ owner: 'a', repo: 'b' }, fake);
  assert.equal(result.branch, 'master');
  assert.deepEqual(result.files, [{ path: 'lib/index.js', size: 10 }]);
});

test('explains missing repos and rate limits', async () => {
  await assert.rejects(
    fetchRepoFiles({ owner: 'a', repo: 'b' }, async () => reply(404, {})),
    { status: 404 },
  );
  await assert.rejects(
    fetchRepoFiles({ owner: 'a', repo: 'b' }, async () =>
      reply(403, {}, { 'x-ratelimit-remaining': '0' }),
    ),
    { status: 429 },
  );
});
