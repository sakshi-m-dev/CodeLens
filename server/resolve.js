import { posix } from 'node:path';

const EXTENSIONS = ['.js', '.jsx', '.ts', '.tsx', '.mjs', '.cjs', '.mts', '.cts'];

// Turns "./db" written inside "src/routes/agent.js" into the real file in the repo,
// e.g. "src/routes/db.js" or "src/routes/db/index.js". Returns null for npm packages.
export function resolveImport(fromPath, specifier, files) {
  if (!specifier.startsWith('.')) return null; // "express", "react", "@scope/pkg"

  const base = posix.normalize(posix.join(posix.dirname(fromPath), specifier));
  const candidates = [
    base,
    ...EXTENSIONS.map((ext) => base + ext),
    ...EXTENSIONS.map((ext) => posix.join(base, 'index' + ext)),
  ];

  // TypeScript projects write "./a.js" even though the file on disk is a.ts
  const jsExt = base.match(/^(.*)\.(m|c)?js$/);
  if (jsExt) {
    const [, stem, kind = ''] = jsExt;
    candidates.push(`${stem}.${kind}ts`, `${stem}.${kind}tsx`);
  }

  return candidates.find((path) => files.has(path)) ?? null;
}
