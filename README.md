# CodeLens

An AI-powered tool for exploring and understanding unfamiliar GitHub codebases.

**Live demo:** [https://YOUR-VERCEL-APP.vercel.app](https://YOUR-VERCEL-APP.vercel.app) _(placeholder — replace after deploying)_

![CodeLens dependency graph and file inspector](client/public/graph-preview.png)

## Features

- **Repository file browser** — Load any public GitHub repo (using `owner/repo`, `github.com/owner/repo`, or a full URL) and browse its folder tree.
- **Interactive import graph** — Visualize internal JavaScript/TypeScript import connections with React Flow and automatic dagre layout. Color-coded by top-level folder, with a toggle to hide isolated files and click-to-zoom neighborhood inspection.
- **AI file explanations** — Click **Explain this file** on any JS/TS file to get a plain-English, markdown-formatted summary covering **Purpose**, **How it works**, **Connections** (using the file's `imports` and `importedBy` lists), and **Watch out for**.
- **Built-in guardrails** — Server-side file fetching (never trusts client-supplied code), response caching (server and client), per-IP rate limiting, and a daily server-wide AI cap.

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Client** | React 19, Vite 8, React Flow (`@xyflow/react`), dagre (`@dagrejs/dagre`), `react-markdown`, `@fontsource/inter`, `@fontsource/jetbrains-mono` |
| **Server** | Node.js (ESM), Express 5, `@babel/parser`, Google Gen AI SDK (`@google/genai`) |
| **Testing** | Node.js built-in test runner (`node:test`, `node:assert`) |
| **Dev & Deploy** | `concurrently`, Render (API), Vercel (client) |

## Getting Started

### Prerequisites

- **Node.js 22.12+** recommended (the server uses `process.loadEnvFile()` and `@babel/parser` v8 targets Node `^22.18.0 || >=24.11.0`).

### Run locally

From the project root:

```bash
npm install
npm run dev
```

- `npm install` installs root devDependencies and runs `postinstall` to install `server/` and `client/` packages.
- `npm run dev` starts both the API server (`http://localhost:3001`) and the Vite dev server (`http://localhost:5173`) with `/api` proxied from Vite to Express.
- Open [http://localhost:5173](http://localhost:5173). Press `Ctrl+C` to stop both processes.

### Environment variables

Copy `server/.env.example` to `server/.env` (never commit `server/.env` — it is listed in `.gitignore`):

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `GEMINI_API_KEY` | For AI explanations | — | API key from [Google AI Studio](https://aistudio.google.com/app/apikey). Read only on the server; never sent to the client or logged. |
| `GEMINI_MODEL` | No | `gemini-3.8-flash` | Gemini model passed to the Interactions API. |
| `GITHUB_TOKEN` | No | — | Raises the GitHub API rate limit (unauthenticated requests are limited to 60/hour). |
| `PORT` | No | `3001` | Port for the Express API server. |

If `server/.env` does not exist, `server/env.js` safely ignores `ENOENT` and the server still starts (browsing and graphing work without a Gemini key).

## How It Works

1. **File tree** — `App.jsx` requests `GET /api/tree`. `server/github.js` looks up the repo's default branch and fetches the full git tree in one call (skipping noisy folders like `node_modules`, `dist`, `build`, `.git`, `.next`, `coverage`, `__pycache__`, and `venv`). `buildTree.js` converts the flat path list into a nested folder structure rendered recursively by `FileTree.jsx`.
2. **Import graph** — Opening the **Graph** tab triggers `useGraph.js` to call `GET /api/graph`. `server/graph.js` downloads up to 300 JS/TS files (8 at a time) via `readFile` in `server/github.js`. `server/imports.js` parses each file with `@babel/parser` to extract `import`, `export ... from`, `require()`, and dynamic `import()` specifiers. `server/resolve.js` resolves relative paths to repo files (skipping npm packages). `graphModel.js` builds edges and lookup maps, `layout.js` computes positions with dagre, and `GraphView.jsx` renders them with React Flow.
3. **AI explanation** — Clicking **Explain this file** in `Details.jsx` calls `useExplain.js`, which posts `{ url, branch, path, imports, importedBy }` to `POST /api/explain`. The server validates inputs, fetches the file directly from `raw.githubusercontent.com`, checks an in-memory cache (max 200 entries, oldest evicted, keyed by SHA-256 of path + code + link lists), truncates code past 30,000 characters, and calls the Gemini Interactions API via `server/gemini.js`. `Details.jsx` renders the markdown under an *"AI-generated, may be wrong"* label, caches results per `owner/repo:path` in the client, and ignores stale responses if you switch files or repos.

## API Reference

| Method | Endpoint | Rate Limit | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | — | Health check returning `{ "ok": true }`. |
| `GET` | `/api/tree?url=<repo>` | 30 req/min per IP | Returns `{ owner, repo, branch, files, truncated }`. |
| `GET` | `/api/graph?url=<repo>` | 30 req/min per IP | Returns `{ owner, repo, branch, files, unreadable, notRead }` with resolved internal imports. |
| `POST` | `/api/explain` | 10 req/min per IP & 300/day server-wide (UTC) | Accepts JSON `{ url, branch, path, imports, importedBy }` and returns `{ explanation, cached }`. Rejects invalid paths, files over 100 KB, and binary files (NUL byte) with `400`. Cached responses do not count toward the daily AI cap. |

## Scripts, Testing & Build

Run from the project root:

| Command | Action |
| --- | --- |
| `npm install` | Installs root, `server/`, and `client/` dependencies |
| `npm run dev` | Starts server and client together |
| `npm test` | Runs all server and client unit tests (`node --test`) |
| `npm run build` | Builds the production client bundle into `client/dist/` |

Tests use injected fakes and never call GitHub or Gemini over the network. You can also run `npm test` inside `server/` or `client/` directly.

## Project Structure

```text
codelens/
├── package.json            # Root scripts (postinstall, dev, test, build)
├── render.yaml             # Render Blueprint for the API service
├── server/
│   ├── env.js              # Safely loads server/.env if present
│   ├── index.js            # Server entry point
│   ├── app.js              # Express routes, validation, cache, rate limits
│   ├── github.js           # GitHub URL parsing, tree fetching, readFile
│   ├── graph.js            # Concurrent file download & import graph builder
│   ├── imports.js          # Babel AST import/require extractor
│   ├── resolve.js          # Relative path & extension resolver
│   ├── gemini.js           # Gemini Interactions API client & prompt builder
│   ├── .env.example        # Environment variable template
│   └── *.test.js           # Server tests
└── client/
    ├── vercel.json         # Rewrites /api/* to the deployed Render API
    ├── vite.config.js      # Dev proxy from /api to localhost:3001
    ├── public/
    │   └── graph-preview.png # Screenshot shown on landing screen & README
    └── src/
        ├── App.jsx         # Landing screen & three-column workspace
        ├── FileTree.jsx    # Collapsible folder/file sidebar with icons
        ├── GraphView.jsx   # React Flow graph, legend, search & minimap
        ├── Details.jsx     # File inspector, badges, chips & 4-card AI summary
        ├── Icons.jsx       # Inline SVG icons & brand mark
        ├── useGraph.js     # Graph fetch & stale-response guard
        ├── useExplain.js   # Explanation fetch, per-file cache & stale guard
        ├── buildTree.js    # Flat paths → nested tree
        ├── fileInfo.js     # Language, icon kind, byte size, truncation helpers
        ├── parseExplanation.js # Splits AI markdown into 4 heading cards
        ├── graphModel.js   # Graph edges & imports/importedBy maps
        ├── layout.js       # dagre graph layout
        ├── colors.js       # Deterministic top-level folder colors
        └── *.test.js       # Client tests
```

## Deploy

CodeLens deploys as two services: the API on **Render** and the client on **Vercel**.

### 1. API on Render (deploy first)

1. Push this repo to GitHub and create a new **Blueprint** on Render connected to it. Render automatically detects [render.yaml](render.yaml):
   - Runtime: `node` (`plan: free`)
   - Root directory: `server`
   - Build command: `npm install`
   - Start command: `npm start`
   - Health check path: `/api/health`
2. Enter your environment variables in the Render dashboard:
   - `GEMINI_API_KEY` *(secret, `sync: false`)* — key from Google AI Studio
   - `GITHUB_TOKEN` *(optional secret, `sync: false`)* — raises GitHub's hourly rate limit
   - `GEMINI_MODEL` — defaults to `gemini-3.8-flash` in `render.yaml`
3. Wait for the first deploy to succeed and copy the service URL (e.g. `https://your-service.onrender.com`).

> Render's free tier sleeps when idle, so the first request after a break can take about a minute to wake up.

### 2. Client on Vercel

1. In [client/vercel.json](client/vercel.json), replace `REPLACE-WITH-YOUR-RENDER-SERVICE.onrender.com` with your Render hostname so `/api/:path*` rewrites proxy straight to Render (no CORS configuration required).
2. Commit and push the change.
3. Import the repo in Vercel with these settings:
   - Root directory: `client`
   - Build command: `npm run build`
   - Output directory: `dist`
4. After deployment finishes, replace the placeholder **Live demo** URL at the top of this README.

## Known Limits

- **Public repos only** — Private GitHub repositories are not supported.
- **JS/TS only** — Import graphs and AI explain buttons apply to JavaScript and TypeScript files (excluding `.d.ts`).
- **Path aliases not resolved** — Imports like `@/components/Card` are skipped, so those edges won't appear in the graph.
- **Size caps** — The graph reads at most 300 code files and skips files over 200 KB. AI explanations reject files over 100 KB or binary files, and truncate code longer than 30,000 characters.
- **Ephemeral state** — Explanation cache (200 entries), rate limits, and the 300/day AI counter live in server memory and reset on restart.
- **Persistence** — No database is used yet; persistent caching (such as MongoDB) is not implemented.
