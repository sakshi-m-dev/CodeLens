import { findImports, isSourceFile } from './imports.js';
import { resolveImport } from './resolve.js';

const MAX_FILES = 300; // read at most this many source files
const MAX_FILE_BYTES = 200_000; // skip bundles and generated files
const AT_ONCE = 8;

// Run fn over items, a few at a time
async function mapLimit(items, limit, fn) {
  const results = new Array(items.length);
  let next = 0;
  async function worker() {
    while (next < items.length) {
      const i = next++;
      results[i] = await fn(items[i]);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}

async function readFile({ owner, repo, branch }, path, fetchFn) {
  const location = [branch, ...path.split('/')].map(encodeURIComponent).join('/');
  try {
    const res = await fetchFn(`https://raw.githubusercontent.com/${owner}/${repo}/${location}`);
    return res.ok ? await res.text() : null;
  } catch {
    return null;
  }
}

export async function buildGraph(repoInfo, fetchFn = fetch) {
  const sources = repoInfo.files.filter((f) => isSourceFile(f.path));
  const toRead = sources.filter((f) => f.size <= MAX_FILE_BYTES).slice(0, MAX_FILES);
  const known = new Set(toRead.map((f) => f.path));

  let unreadable = 0;
  const files = await mapLimit(toRead, AT_ONCE, async ({ path }) => {
    const code = await readFile(repoInfo, path, fetchFn);
    const specifiers = code === null ? null : findImports(code, path);
    if (specifiers === null) {
      unreadable++;
      return { path, imports: [] };
    }
    const imports = specifiers
      .map((spec) => resolveImport(path, spec, known))
      .filter((target) => target && target !== path);
    return { path, imports: [...new Set(imports)] };
  });

  return {
    owner: repoInfo.owner,
    repo: repoInfo.repo,
    branch: repoInfo.branch,
    files,
    unreadable, // files that could not be downloaded or parsed
    notRead: sources.length - toRead.length, // too big, or past the 300 file limit
  };
}
