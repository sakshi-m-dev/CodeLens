const SOURCE_RE = /\.(js|jsx|mjs|cjs|ts|tsx|mts|cts)$/i;

export const isSourcePath = (path) => SOURCE_RE.test(path) && !/\.d\.ts$/i.test(path);

export const baseName = (path) => path.split('/').pop() || path;

export const dirName = (path) => {
  const idx = path.lastIndexOf('/');
  return idx === -1 ? '(root)' : path.slice(0, idx);
};

const EXT_INFO = {
  js: { language: 'JavaScript', kind: 'js' },
  mjs: { language: 'JavaScript', kind: 'js' },
  cjs: { language: 'JavaScript', kind: 'js' },
  jsx: { language: 'JSX', kind: 'jsx' },
  ts: { language: 'TypeScript', kind: 'ts' },
  mts: { language: 'TypeScript', kind: 'ts' },
  cts: { language: 'TypeScript', kind: 'ts' },
  tsx: { language: 'TSX', kind: 'tsx' },
  json: { language: 'JSON', kind: 'json' },
  md: { language: 'Markdown', kind: 'md' },
  mdx: { language: 'Markdown', kind: 'md' },
  css: { language: 'CSS', kind: 'css' },
  scss: { language: 'SCSS', kind: 'css' },
  html: { language: 'HTML', kind: 'html' },
  htm: { language: 'HTML', kind: 'html' },
  yml: { language: 'YAML', kind: 'config' },
  yaml: { language: 'YAML', kind: 'config' },
  toml: { language: 'TOML', kind: 'config' },
  svg: { language: 'SVG', kind: 'img' },
  png: { language: 'Image', kind: 'img' },
  jpg: { language: 'Image', kind: 'img' },
  jpeg: { language: 'Image', kind: 'img' },
  webp: { language: 'Image', kind: 'img' },
  gif: { language: 'Image', kind: 'img' },
  py: { language: 'Python', kind: 'code' },
  sh: { language: 'Shell', kind: 'code' },
  sql: { language: 'SQL', kind: 'code' },
};

function extOf(path) {
  const name = baseName(path).toLowerCase();
  if (name.endsWith('.d.ts')) return 'ts';
  const dot = name.lastIndexOf('.');
  return dot > 0 ? name.slice(dot + 1) : '';
}

export function languageOf(path) {
  const name = baseName(path).toLowerCase();
  if (name === 'dockerfile') return 'Docker';
  if (name.startsWith('.env')) return 'Env';
  return EXT_INFO[extOf(path)]?.language ?? 'File';
}

export function fileKind(path) {
  const name = baseName(path).toLowerCase();
  if (name.startsWith('.env') || name.startsWith('.git') || name === 'dockerfile') return 'config';
  return EXT_INFO[extOf(path)]?.kind ?? 'file';
}

export function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb < 10 ? kb.toFixed(1) : Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}

// Shortens long names in the middle so both the start and file extension stay readable
export function middleTruncate(text, max = 22) {
  if (text.length <= max || max < 5) return text;
  const keepEnd = Math.max(4, Math.floor((max - 1) * 0.4));
  const keepStart = max - 1 - keepEnd;
  return `${text.slice(0, keepStart)}…${text.slice(text.length - keepEnd)}`;
}

// Matches server MAX_FILES (300) so the loading label reflects how many files are scanned
export function countScannableFiles(files = []) {
  let count = 0;
  for (const file of files) {
    if (isSourcePath(file.path) && file.size <= 200_000) count++;
    if (count >= 300) break;
  }
  return count;
}
