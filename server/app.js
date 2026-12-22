import express from 'express';
import { parseRepoUrl, fetchRepoFiles, GitHubError } from './github.js';
import { buildGraph } from './graph.js';

export const app = express();

// Wraps a route so every endpoint reports errors the same way
function route(handler) {
  return async (req, res) => {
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

app.get('/api/tree', route((target) => fetchRepoFiles(target)));

app.get(
  '/api/graph',
  route(async (target) => buildGraph(await fetchRepoFiles(target))),
);
