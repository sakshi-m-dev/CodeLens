import { createHash } from 'node:crypto';
import express from 'express';
import { parseRepoUrl, fetchRepoFiles, readFile, GitHubError } from './github.js';
import { buildGraph } from './graph.js';
import { explainFile, GeminiError } from './gemini.js';

const MAX_PATH_CHARS = 300;
const MAX_LINKS = 40;
const MAX_EXPLAIN_BYTES = 100_000;
const MAX_CACHE_ENTRIES = 200;
const RATE_LIMIT_WINDOW_MS = 60_000;
const EXPLAIN_RATE_LIMIT = 10;
const READ_RATE_LIMIT = 30;
const DAILY_EXPLAIN_LIMIT = 300;

function isValidPath(path) {
  return (
    typeof path === 'string' &&
    path.length > 0 &&
    path.length <= MAX_PATH_CHARS &&
    !path.startsWith('/') &&
    !path.includes('..') &&
    !path.includes('\0')
  );
}

function isValidLinkList(value) {
  return (
    Array.isArray(value) &&
    value.length <= MAX_LINKS &&
    value.every((item) => typeof item === 'string')
  );
}

function createRateLimiter(max, windowMs, now = Date.now) {
  const hits = new Map();
  return (ip) => {
    const t = now();
    const recent = (hits.get(ip) ?? []).filter((time) => t - time < windowMs);
    if (recent.length >= max) {
      hits.set(ip, recent);
      return false;
    }
    recent.push(t);
    hits.set(ip, recent);
    return true;
  };
}

function utcDay(now) {
  return new Date(now()).toISOString().slice(0, 10);
}

function createDailyCap(max, now = Date.now) {
  let day = utcDay(now);
  let count = 0;
  return () => {
    const today = utcDay(now);
    if (today !== day) {
      day = today;
      count = 0;
    }
    if (count >= max) return false;
    count++;
    return true;
  };
}

function createCache(maxEntries) {
  const store = new Map();
  return {
    get(key) {
      return store.get(key);
    },
    has(key) {
      return store.has(key);
    },
    set(key, value) {
      if (!store.has(key) && store.size >= maxEntries) {
        const oldest = store.keys().next().value;
        store.delete(oldest);
      }
      store.set(key, value);
    },
  };
}

export function createApp({
  explain = explainFile,
  fetchFn = fetch,
  dailyExplainLimit = DAILY_EXPLAIN_LIMIT,
  now = Date.now,
} = {}) {
  const app = express();
  const allowExplain = createRateLimiter(EXPLAIN_RATE_LIMIT, RATE_LIMIT_WINDOW_MS, now);
  const allowTree = createRateLimiter(READ_RATE_LIMIT, RATE_LIMIT_WINDOW_MS, now);
  const allowGraph = createRateLimiter(READ_RATE_LIMIT, RATE_LIMIT_WINDOW_MS, now);
  const allowDailyExplain = createDailyCap(dailyExplainLimit, now);
  const explanationCache = createCache(MAX_CACHE_ENTRIES);

  app.set('trust proxy', 1);
  app.use(express.json());

  app.get('/api/health', (req, res) => {
    res.json({ ok: true });
  });

  // Wraps a route so every endpoint reports errors the same way
  function route(allow, handler) {
    return async (req, res) => {
      if (!allow(req.ip)) {
        return res.status(429).json({ error: 'Too many requests. Please wait a minute and try again.' });
      }
      const target = parseRepoUrl(req.query.url);
      if (!target) {
        return res.status(400).json({ error: 'Enter a GitHub repo, like expressjs/cors.' });
      }
      try {
        res.json(await handler(target));
      } catch (err) {
        if (err instanceof GitHubError) {
          return res.status(err.status).json({ error: err.message });
        }
        console.error(err);
        res.status(500).json({ error: 'Something went wrong on the server.' });
      }
    };
  }

  app.get('/api/tree', route(allowTree, (target) => fetchRepoFiles(target, fetchFn)));

  app.get(
    '/api/graph',
    route(allowGraph, async (target) => buildGraph(await fetchRepoFiles(target, fetchFn), fetchFn)),
  );

  app.post('/api/explain', async (req, res) => {
    if (!allowExplain(req.ip)) {
      return res.status(429).json({ error: 'Too many requests. Try again in a minute.' });
    }

    const { url, branch, path, imports = [], importedBy = [] } = req.body ?? {};
    const target = parseRepoUrl(url);
    if (!target) {
      return res.status(400).json({ error: 'Enter a GitHub repo, like expressjs/cors.' });
    }
    if (typeof branch !== 'string' || !branch.trim() || branch.includes('..')) {
      return res.status(400).json({ error: 'Invalid branch name.' });
    }
    if (!isValidPath(path)) {
      return res.status(400).json({ error: 'Invalid file path.' });
    }
    if (!isValidLinkList(imports) || !isValidLinkList(importedBy)) {
      return res.status(400).json({ error: 'Imports lists must be at most 40 strings each.' });
    }

    const code = await readFile({ ...target, branch }, path, fetchFn);
    if (code === null) {
      return res.status(404).json({ error: 'Could not read that file from GitHub.' });
    }
    if (Buffer.byteLength(code, 'utf8') > MAX_EXPLAIN_BYTES) {
      return res.status(400).json({ error: 'This file is over 100 KB and too large to explain.' });
    }
    if (code.includes('\0')) {
      return res.status(400).json({ error: 'Binary files cannot be explained.' });
    }

    const cacheKey = createHash('sha256')
      .update(JSON.stringify({ path, code, imports, importedBy }))
      .digest('hex');

    if (explanationCache.has(cacheKey)) {
      return res.json({ explanation: explanationCache.get(cacheKey), cached: true });
    }

    if (!allowDailyExplain()) {
      return res.status(429).json({ error: 'Daily AI limit reached, try again tomorrow.' });
    }

    try {
      const explanation = await explain({ path, code, imports, importedBy });
      explanationCache.set(cacheKey, explanation);
      return res.json({ explanation, cached: false });
    } catch (err) {
      if (err instanceof GeminiError || err instanceof GitHubError) {
        return res.status(err.status).json({ error: err.message });
      }
      console.error(err);
      return res.status(500).json({ error: 'Something went wrong on the server.' });
    }
  });

  return app;
}

export const app = createApp();
