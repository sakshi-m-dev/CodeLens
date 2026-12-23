const API = 'https://api.github.com';

// Folders that only add noise when you are trying to read a codebase
const SKIP = /(^|\/)(node_modules|dist|build|\.git|\.next|coverage|__pycache__|venv)\//;

// Accepts "owner/repo", "github.com/owner/repo" or a full URL
export function parseRepoUrl(input = '') {
  const cleaned = String(input)
    .trim()
    .replace(/^(https?:\/\/)?(www\.)?github\.com\//i, '');
  const match = cleaned.match(/^([\w-]+)\/([\w.-]+?)(\.git)?(\/.*)?$/);
  if (!match || /^\.+$/.test(match[2])) return null;
  return { owner: match[1], repo: match[2] };
}

export class GitHubError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

async function githubGet(path, fetchFn) {
  const headers = { Accept: 'application/vnd.github+json', 'User-Agent': 'codelens' };
  if (process.env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  }

  const res = await fetchFn(API + path, { headers });
  if (res.ok) return res.json();

  if (res.status === 404) throw new GitHubError(404, 'Repo not found. Is it public?');
  if (res.status === 409) throw new GitHubError(409, 'This repo is empty.');
  if (res.status === 429 || res.headers.get('x-ratelimit-remaining') === '0') {
    throw new GitHubError(429, 'GitHub rate limit reached. Add a GITHUB_TOKEN or try later.');
  }
  throw new GitHubError(502, `GitHub request failed (${res.status}).`);
}

export async function fetchRepoFiles({ owner, repo }, fetchFn = fetch) {
  // 1. Find the default branch (not every repo uses "main")
  const info = await githubGet(`/repos/${owner}/${repo}`, fetchFn);
  const branch = info.default_branch;

  // 2. Get every file in one request
  const data = await githubGet(
    `/repos/${owner}/${repo}/git/trees/${encodeURIComponent(branch)}?recursive=1`,
    fetchFn,
  );

  const files = data.tree
    .filter((item) => item.type === 'blob' && !SKIP.test(item.path))
    .map((item) => ({ path: item.path, size: item.size }));

  // "truncated" is true when the repo is too big for GitHub to list in full
  return { owner, repo, branch, files, truncated: data.truncated };
}

export async function readFile({ owner, repo, branch }, path, fetchFn = fetch) {
  const location = [branch, ...path.split('/')].map(encodeURIComponent).join('/');
  try {
    const res = await fetchFn(`https://raw.githubusercontent.com/${owner}/${repo}/${location}`);
    return res.ok ? await res.text() : null;
  } catch {
    return null;
  }
}
