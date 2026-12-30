import { useEffect, useMemo, useState } from 'react';
import FileTree from './FileTree.jsx';
import GraphView from './GraphView.jsx';
import Details from './Details.jsx';
import { buildTree } from './buildTree.js';
import { useGraph } from './useGraph.js';
import { folderColors } from './colors.js';
import { countScannableFiles, isSourcePath } from './fileInfo.js';
import { BrandMark, SectionIcon } from './Icons.jsx';

const EXAMPLES = ['sakshi-m-dev/RecoverAI', 'expressjs/cors'];

const HOW_CARDS = [
  { step: '1', title: 'Paste a repo', text: 'Enter any public GitHub owner/repo or URL to load its structure.' },
  { step: '2', title: 'See how files connect', text: 'Trace imports and dependents visually across folders.' },
  { step: '3', title: 'Click a file to learn what it does', text: 'Get a plain-English summary of purpose, flow, and gotchas.' },
];

export default function App() {
  const [url, setUrl] = useState('');
  const [repo, setRepo] = useState(null);
  const [selected, setSelected] = useState(null);
  const [hideIsolated, setHideIsolated] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [previewMissing, setPreviewMissing] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const graph = useGraph(repo);

  const tree = useMemo(() => (repo ? buildTree(repo.files) : null), [repo]);
  const filesByPath = useMemo(
    () => new Map((repo?.files ?? []).map((f) => [f.path, f])),
    [repo],
  );
  const scannableCount = useMemo(
    () => (repo ? countScannableFiles(repo.files) : 0),
    [repo],
  );

  // Automatically load the import graph as soon as a repo opens
  useEffect(() => {
    if (repo && graph.status === 'idle') {
      graph.load();
    }
  }, [repo, graph.status, graph.load]);

  async function openRepo(targetUrl) {
    const cleaned = targetUrl.trim();
    if (!cleaned) return;
    setUrl(cleaned);
    setLoading(true);
    setError('');
    setRepo(null);
    setSelected(null);

    try {
      const res = await fetch(`/api/tree?url=${encodeURIComponent(cleaned)}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not reach the server.');
      setRepo(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(event) {
    event.preventDefault();
    openRepo(url);
  }

  function goHome() {
    setRepo(null);
    setSelected(null);
    setError('');
  }

  // From the graph or the link chips: select by path (null clears)
  const selectPath = (path) => setSelected(path ? (filesByPath.get(path) ?? null) : null);

  const colors = useMemo(() => {
    if (graph.model?.files.length) {
      return folderColors(graph.model.files.map((f) => f.path));
    }
    if (!repo) return new Map();
    const sourcePaths = repo.files.filter((f) => isSourcePath(f.path)).map((f) => f.path);
    return folderColors(sourcePaths.length ? sourcePaths : repo.files.map((f) => f.path));
  }, [graph.model, repo]);

  const statsLabel = graph.status === 'ready' && graph.model
    ? [
        `${graph.model.files.length} code files`,
        `${graph.model.edges.length} imports`,
        graph.data.unreadable > 0 ? `${graph.data.unreadable} unreadable` : null,
        graph.data.notRead > 0 ? `${graph.data.notRead} skipped` : null,
      ]
        .filter(Boolean)
        .join(' · ')
    : '';

  if (!repo) {
    return (
      <div className="landing-shell">
        <header className="landing-nav">
          <div className="brand">
            <BrandMark size={24} />
            <span>CodeLens</span>
          </div>
        </header>

        <main className="landing">
          <section className="hero">
            <h1>Understand any GitHub repo in minutes</h1>
            <p className="hero-subtitle">
              See how files connect, then click one for a plain-English explanation.
            </p>

            <form className="hero-form" onSubmit={handleSubmit}>
              <input
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="owner/repo or a GitHub URL"
                aria-label="GitHub repository"
                autoComplete="off"
              />
              <button
                type="submit"
                className="primary-btn hero-open"
                disabled={loading || !url.trim()}
              >
                {loading ? 'Loading…' : 'Open'}
              </button>
            </form>

            {error && (
              <p className="error hero-error" role="alert">
                {error}
              </p>
            )}

            <div className="example-row" aria-label="Example repositories">
              <span className="example-label">Try:</span>
              {EXAMPLES.map((example) => (
                <button
                  key={example}
                  type="button"
                  className="example-chip mono"
                  disabled={loading}
                  onClick={() => openRepo(example)}
                >
                  {example}
                </button>
              ))}
            </div>
          </section>

          <section className="step-cards" aria-label="How CodeLens works">
            {HOW_CARDS.map(({ step, title, text }) => (
              <article key={step} className="step-card">
                <span className="step-num">{step}</span>
                <h2>{title}</h2>
                <p>{text}</p>
              </article>
            ))}
          </section>

          {!previewMissing && (
            <figure className="preview-frame">
              <img
                src="/graph-preview.png"
                alt="CodeLens dependency graph showing connected source files grouped by folder color"
                onError={() => setPreviewMissing(true)}
              />
            </figure>
          )}
        </main>
      </div>
    );
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-left">
          <button type="button" className="brand-btn" onClick={goHome} title="Back to home">
            <BrandMark size={22} />
            <span>CodeLens</span>
          </button>
          <button
            type="button"
            className="icon-btn sidebar-toggle"
            onClick={() => setSidebarOpen((open) => !open)}
            aria-expanded={sidebarOpen}
            aria-label={sidebarOpen ? 'Hide file tree' : 'Show file tree'}
            title={sidebarOpen ? 'Hide file tree' : 'Show file tree'}
          >
            <SectionIcon kind="sidebar" size={16} />
          </button>
          <span className="repo-badge mono" title={`${repo.owner}/${repo.repo} (${repo.branch})`}>
            {repo.owner}/{repo.repo}
            <span className="repo-branch"> · {repo.branch}</span>
          </span>
        </div>

        <form className="topbar-form" onSubmit={handleSubmit}>
          <input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="owner/repo or URL"
            aria-label="Open another GitHub repository"
            autoComplete="off"
          />
          <button type="submit" className="primary-btn" disabled={loading || !url.trim()}>
            {loading ? 'Loading…' : 'Open'}
          </button>
        </form>
      </header>

      {error && (
        <p className="error topbar-error" role="alert">
          {error}
        </p>
      )}

      <main className={sidebarOpen ? 'workspace' : 'workspace sidebar-collapsed'}>
        {sidebarOpen && (
          <nav className="sidebar" aria-label="Repository files">
            <div className="sidebar-head">
              <span className="sidebar-title">Files</span>
              <span className="count-pill">{repo.files.length}</span>
            </div>
            {repo.truncated && (
              <p className="sidebar-note">Large repo — file list is incomplete.</p>
            )}
            <FileTree
              key={`${repo.owner}/${repo.repo}`}
              node={tree}
              selected={selected?.path}
              onSelect={setSelected}
              colors={colors}
            />
          </nav>
        )}

        <section className="stage" aria-label="Dependency graph">
          {(graph.status === 'idle' || graph.status === 'loading') && (
            <div className="stage-state" role="status">
              <div className="spinner" aria-hidden="true" />
              <h2>
                Reading {scannableCount > 0 ? `${scannableCount} files…` : 'repository files…'}
              </h2>
              <p>Mapping imports between JavaScript and TypeScript files.</p>
            </div>
          )}

          {graph.status === 'error' && (
            <div className="stage-state" role="alert">
              <h2>Could not build the graph</h2>
              <p className="error">{graph.error}</p>
              <button type="button" className="primary-btn" onClick={graph.load}>
                Try again
              </button>
            </div>
          )}

          {graph.status === 'ready' && graph.model.files.length === 0 && (
            <div className="stage-state">
              <SectionIcon kind="folder" size={26} />
              <h2>No JavaScript or TypeScript graph here</h2>
              <p>
                The import graph currently supports JavaScript and TypeScript files.
                You can still browse this repository using the file tree on the left.
              </p>
            </div>
          )}

          {graph.status === 'ready' && graph.model.files.length > 0 && (
            <GraphView
              model={graph.model}
              colors={colors}
              hideIsolated={hideIsolated}
              onToggleIsolated={setHideIsolated}
              selectedPath={selected?.path}
              onSelect={selectPath}
              stats={statsLabel}
            />
          )}
        </section>

        <Details
          repo={repo}
          file={selected}
          model={graph.model}
          graphStatus={graph.status}
          onSelectPath={selectPath}
        />
      </main>
    </div>
  );
}
