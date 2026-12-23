# CodeLens

An AI-powered tool for reading unfamiliar codebases.

**Live demo:** [https://YOUR-VERCEL-APP.vercel.app](https://YOUR-VERCEL-APP.vercel.app) _(placeholder — replace after deploying)_

## Run it
Needs Node 22.12 or newer. From the project root:

    npm install
    npm run dev

The app is at http://localhost:5173. Press Ctrl+C to stop both server and client.

Optional: copy `server/.env.example` to `server/.env`:
- Add a GitHub token (`GITHUB_TOKEN`) to raise the GitHub rate limit.
- For AI explanations (step 3), get a Gemini API key from [Google AI Studio](https://aistudio.google.com/app/apikey) and set `GEMINI_API_KEY` (and optionally `GEMINI_MODEL`, default `gemini-3.8-flash`). Never commit `server/.env`.

Tests: `npm test` from the project root (or inside `server/` or `client/`).

## Progress
- [x] 1. Load a public repo and browse its files
- [x] 2. Draw import connections with React Flow
- [x] 3. AI explanation for a selected file
- [x] 4. Deploy

MongoDB comes in when there is something worth saving (such as cached explanations).

## How step 1 works
1. `App.jsx` sends the repo name to `/api/tree`.
2. `server/github.js` asks GitHub for the default branch, then the full file list.
3. `buildTree.js` turns the flat paths into folders.
4. `FileTree.jsx` draws them, calling itself for each sub-folder.

## How step 2 works
1. Opening the Graph tab calls `/api/graph` (`useGraph.js`).
2. `server/graph.js` downloads each JS/TS file, 8 at a time, using `readFile` from `server/github.js`.
3. `server/imports.js` parses a file with Babel and collects every module it loads:
   `import`, `export ... from`, `require()` and `import()`.
4. `server/resolve.js` turns `./db` into the real file (`db.js`, or `db/index.js`).
   npm packages are skipped, since only your own files become boxes.
5. `graphModel.js` turns the result into edges plus "imports" and "imported by" lookups.
6. `layout.js` (dagre) places the boxes. `GraphView.jsx` draws them with React Flow
   and zooms to a file's neighbourhood when you click it.

## How step 3 works
1. Clicking **Explain this file** in `Details.jsx` calls `useExplain.js`, which posts the repo, branch, file path, and import lists to `POST /api/explain`.
2. `server/app.js` validates the input, rate-limits requests (10/min per IP), and fetches the file directly from GitHub with `readFile` (rejecting files over 100 KB or binary files with NUL bytes).
3. Responses are cached in memory (up to 200 entries, oldest evicted) using a sha256 hash of `path`, file contents, `imports`, and `importedBy`.
4. `server/gemini.js` truncates code past 30,000 characters and calls the Gemini Interactions API (`@google/genai`) with the key kept strictly on the server.
5. `Details.jsx` renders the markdown explanation with `react-markdown` under an "AI-generated, may be wrong" label, and `useExplain.js` caches results per `owner/repo:path` while ignoring stale responses.

## Deploy
CodeLens deploys as two services: the API on **Render** and the client on **Vercel**.

### 1. API on Render (deploy first)
1. Push this repo to GitHub and create a new **Blueprint** (or Web Service) on Render connected to it. Render reads the root [render.yaml](render.yaml):
   - Runtime: `node` (free plan)
   - Root directory: `server`
   - Build command: `npm install`
   - Start command: `npm start`
   - Health check path: `/api/health`
2. Set these environment variables in the Render dashboard:
   - `GEMINI_API_KEY` *(secret, `sync: false`)* — your Gemini API key from Google AI Studio
   - `GITHUB_TOKEN` *(optional secret, `sync: false`)* — raises GitHub's hourly rate limit
   - `GEMINI_MODEL` *(set to `gemini-3.8-flash` in `render.yaml`)*
3. Wait for the first deploy to finish and copy the service URL (e.g. `https://codelens-api.onrender.com`).

> Note: Render's free tier sleeps when idle, so the first request after a break can take about a minute to wake up.

### 2. Client on Vercel
1. Put your Render service URL into [client/vercel.json](client/vercel.json), replacing `REPLACE-WITH-YOUR-RENDER-SERVICE.onrender.com` so `/api/:path*` rewrites proxy straight to Render (no CORS setup needed).
2. Commit and push that change.
3. Import the repo in Vercel with these settings:
   - Root directory: `client`
   - Build command: `npm run build`
   - Output directory: `dist`
4. Deploy, then replace the placeholder **Live demo** link at the top of this README with your Vercel URL.

## Known limits
- JavaScript and TypeScript only.
- Path aliases like `@/components/Card` are not resolved yet, so those links are missing.
- Reads at most 300 code files, and skips files over 200 KB.
- Public repos only.
