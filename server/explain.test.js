import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from './app.js';

async function withServer(options, fn) {
  const app = createApp(options);
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;
  try {
    await fn(baseUrl);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

async function postExplain(baseUrl, body) {
  const res = await fetch(`${baseUrl}/api/explain`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return { status: res.status, data: await res.json() };
}

const defaultFetch = async () => new Response('export const x = 1;');
const validBody = {
  url: 'owner/repo',
  branch: 'main',
  path: 'src/x.js',
  imports: ['./a.js'],
  importedBy: ['./index.js'],
};

test('returns cached explanation for an identical second request', async () => {
  let calls = 0;
  const explain = async () => {
    calls++;
    return '## Purpose\nExports x.';
  };

  await withServer({ explain, fetchFn: defaultFetch }, async (baseUrl) => {
    const first = await postExplain(baseUrl, validBody);
    assert.equal(first.status, 200);
    assert.deepEqual(first.data, { explanation: '## Purpose\nExports x.', cached: false });

    const second = await postExplain(baseUrl, validBody);
    assert.equal(second.status, 200);
    assert.deepEqual(second.data, { explanation: '## Purpose\nExports x.', cached: true });
    assert.equal(calls, 1);
  });
});

test('ignores code sent by the client and reads from GitHub', async () => {
  let seenCode;
  const explain = async ({ code }) => {
    seenCode = code;
    return '## Purpose\nOk.';
  };

  await withServer({ explain, fetchFn: defaultFetch }, async (baseUrl) => {
    const res = await postExplain(baseUrl, { ...validBody, code: 'EVIL INJECTED CODE' });
    assert.equal(res.status, 200);
    assert.equal(seenCode, 'export const x = 1;');
  });
});

test('rejects invalid paths with 400', async () => {
  await withServer({ explain: async () => 'nope', fetchFn: defaultFetch }, async (baseUrl) => {
    for (const path of ['/etc/passwd', '../secret.js', 'a/../b.js', 'x'.repeat(301), '']) {
      const res = await postExplain(baseUrl, { ...validBody, path });
      assert.equal(res.status, 400, `expected 400 for path=${path.slice(0, 20)}`);
    }
  });
});

test('rejects files over 100 KB or containing a NUL byte with 400', async () => {
  const bigFetch = async () => new Response('a'.repeat(100_001));
  await withServer({ explain: async () => 'nope', fetchFn: bigFetch }, async (baseUrl) => {
    const res = await postExplain(baseUrl, validBody);
    assert.equal(res.status, 400);
  });

  const binaryFetch = async () => new Response('abc\0def');
  await withServer({ explain: async () => 'nope', fetchFn: binaryFetch }, async (baseUrl) => {
    const res = await postExplain(baseUrl, validBody);
    assert.equal(res.status, 400);
  });
});

test('rate limits the 11th request in a minute with 429', async () => {
  const explain = async () => '## Purpose\nOk.';
  await withServer({ explain, fetchFn: defaultFetch }, async (baseUrl) => {
    for (let i = 0; i < 10; i++) {
      const res = await postExplain(baseUrl, validBody);
      assert.equal(res.status, 200, `request ${i + 1} should succeed`);
    }
    const eleventh = await postExplain(baseUrl, validBody);
    assert.equal(eleventh.status, 429);
  });
});

test('health endpoint returns { ok: true }', async () => {
  await withServer({ explain: async () => '', fetchFn: defaultFetch }, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { ok: true });
  });
});

test('rate limits /api/tree and /api/graph at 30 requests per minute', async () => {
  const fakeGitHub = async (url) => {
    if (url.includes('/git/trees/')) {
      return new Response(JSON.stringify({ truncated: false, tree: [] }), { status: 200 });
    }
    return new Response(JSON.stringify({ default_branch: 'main' }), { status: 200 });
  };

  await withServer({ explain: async () => '', fetchFn: fakeGitHub }, async (baseUrl) => {
    for (let i = 0; i < 30; i++) {
      const res = await fetch(`${baseUrl}/api/tree?url=owner/repo`);
      assert.equal(res.status, 200, `tree request ${i + 1} should succeed`);
    }
    const blockedTree = await fetch(`${baseUrl}/api/tree?url=owner/repo`);
    assert.equal(blockedTree.status, 429);

    for (let i = 0; i < 30; i++) {
      const res = await fetch(`${baseUrl}/api/graph?url=owner/repo`);
      assert.equal(res.status, 200, `graph request ${i + 1} should succeed`);
    }
    const blockedGraph = await fetch(`${baseUrl}/api/graph?url=owner/repo`);
    assert.equal(blockedGraph.status, 429);
  });
});

test('enforces daily AI explanation cap and resets at midnight UTC', async () => {
  let currentTime = Date.parse('2026-12-23T23:59:00.000Z');
  const now = () => currentTime;
  const explain = async ({ path }) => `## Purpose\nExplains ${path}.`;

  await withServer(
    { explain, fetchFn: defaultFetch, dailyExplainLimit: 2, now },
    async (baseUrl) => {
      const r1 = await postExplain(baseUrl, { ...validBody, path: 'src/a.js' });
      const r2 = await postExplain(baseUrl, { ...validBody, path: 'src/b.js' });
      assert.equal(r1.status, 200);
      assert.equal(r2.status, 200);

      // Cached explanations don't hit the daily AI limit
      const cached = await postExplain(baseUrl, { ...validBody, path: 'src/a.js' });
      assert.equal(cached.status, 200);
      assert.equal(cached.data.cached, true);

      // Third uncached explanation hits the daily limit
      const blocked = await postExplain(baseUrl, { ...validBody, path: 'src/c.js' });
      assert.equal(blocked.status, 429);
      assert.equal(blocked.data.error, 'Daily AI limit reached, try again tomorrow.');

      // After midnight UTC (and a new minute), the daily cap resets
      currentTime = Date.parse('2026-12-24T00:01:00.000Z');
      const reset = await postExplain(baseUrl, { ...validBody, path: 'src/c.js' });
      assert.equal(reset.status, 200);
    },
  );
});
