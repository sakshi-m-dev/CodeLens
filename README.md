# CodeLens

An AI-powered tool for reading unfamiliar codebases.

## Run it
Needs Node 22.12 or newer. Use two terminals.

    cd server && npm install && npm run dev
    cd client && npm install && npm run dev

Open the address Vite prints (usually http://localhost:5173).

Optional: copy `server/.env.example` to `server/.env` and add a GitHub token
to raise the rate limit. Never commit that file.

Tests: `npm test` inside `server/` or `client/`.

## Progress
- [x] 1. Load a public repo and browse its files
- [x] 2. Draw import connections with React Flow
- [ ] 3. AI explanation for a selected file
- [ ] 4. Deploy

MongoDB comes in when there is something worth saving (such as cached explanations).

## How step 1 works
1. `App.jsx` sends the repo name to `/api/tree`.
2. `server/github.js` asks GitHub for the default branch, then the full file list.
3. `buildTree.js` turns the flat paths into folders.
4. `FileTree.jsx` draws them, calling itself for each sub-folder.

## How step 2 works
1. Opening the Graph tab calls `/api/graph` (`useGraph.js`).
2. `server/graph.js` downloads each JS/TS file, 8 at a time.
3. `server/imports.js` parses a file with Babel and collects every module it loads:
   `import`, `export ... from`, `require()` and `import()`.
4. `server/resolve.js` turns `./db` into the real file (`db.js`, or `db/index.js`).
   npm packages are skipped, since only your own files become boxes.
5. `graphModel.js` turns the result into edges plus "imports" and "imported by" lookups.
6. `layout.js` (dagre) places the boxes. `GraphView.jsx` draws them with React Flow
   and zooms to a file's neighbourhood when you click it.

## Known limits
- JavaScript and TypeScript only.
- Path aliases like `@/components/Card` are not resolved yet, so those links are missing.
- Reads at most 300 code files, and skips files over 200 KB.
- Public repos only.
