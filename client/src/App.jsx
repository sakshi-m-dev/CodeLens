import { useMemo, useState } from 'react';
import FileTree from './FileTree.jsx';
import GraphView from './GraphView.jsx';
import Details from './Details.jsx';
import { buildTree } from './buildTree.js';
import { useGraph } from './useGraph.js';
import { folderColors } from './colors.js';

export default function App() {
  const [url, setUrl] = useState('');
  const [repo, setRepo] = useState(null);
  const [selected, setSelected] = useState(null);
  const [tab, setTab] = useState('files');
  const [hideIsolated, setHideIsolated] = useState(true);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const graph = useGraph(repo);

  const tree = useMemo(() => (repo ? buildTree(repo.files) : null), [repo]);
  const filesByPath = useMemo(
    () => new Map((repo?.files ?? []).map((f) => [f.path, f])),
    [repo],
  );

  async function loadRepo(event) {
    event.preventDefault();
    setLoading(true);
    setError('');
    setRepo(null);
    setSelected(null);
    setTab('files');

    try {
      const res = await fetch(`/api/tree?url=${encodeURIComponent(url)}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not reach the server.');
      setRepo(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function openTab(name) {
    setTab(name);
    if (name === 'graph' && graph.status === 'idle') graph.load();
  }

  // From the graph or the link lists: select by path (null clears)
  const selectPath = (path) => setSelected(path ? (filesByPath.get(path) ?? null) : null);

  const colors = useMemo(
    () => (graph.model ? folderColors(graph.model.files.map((f) => f.path)) : null),
    [graph.model],
  );

  return (
    <main>
      <header>
        <h1>CodeLens</h1>
        <form onSubmit={loadRepo}>
          <input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="expressjs/cors or a GitHub URL"
            aria-label="GitHub repository"
          />
          <button disabled={loading || !url.trim()}>{loading ? 'Loading…' : 'Open'}</button>
        </form>
      </header>

      {error && <p className="error" role="alert">{error}</p>}

      {repo && (
        <>
          <p className="meta">
            {repo.owner}/{repo.repo} · {repo.branch} · {repo.files.length} files
            {repo.truncated && ' (large repo, list is incomplete)'}
          </p>
          <div className="panes">
            <nav>
              <FileTree
                key={`${repo.owner}/${repo.repo}`}
                node={tree}
                selected={selected?.path}
                onSelect={setSelected}
              />
            </nav>

            <section>
              <div className="tabs" role="tablist">
                {[['files', 'File'], ['graph', 'Graph']].map(([name, label]) => (
                  <button
                    key={name}
                    role="tab"
                    aria-selected={tab === name}
                    className={tab === name ? 'tab active' : 'tab'}
                    onClick={() => openTab(name)}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {tab === 'graph' && (
                <>
                  {graph.status === 'loading' && <p className="hint">Reading the code… this can take a few seconds.</p>}
                  {graph.status === 'error' && (
                    <p className="error" role="alert">
                      {graph.error} <button className="link" onClick={graph.load}>Try again</button>
                    </p>
                  )}
                  {graph.status === 'ready' && (
                    <>
                      <div className="graph-bar">
                        <label>
                          <input
                            type="checkbox"
                            checked={hideIsolated}
                            onChange={(e) => setHideIsolated(e.target.checked)}
                          />{' '}
                          Hide files with no links
                        </label>
                        <span className="folders">
                          {[...colors].map(([folder, color]) => (
                            <span key={folder}>
                              <span className="dot" style={{ background: color }} /> {folder}
                            </span>
                          ))}
                        </span>
                      </div>
                      <p className="meta">
                        {graph.model.files.length} code files · {graph.model.edges.length} imports
                        {graph.data.unreadable > 0 && ` · ${graph.data.unreadable} could not be read`}
                        {graph.data.notRead > 0 && ` · ${graph.data.notRead} skipped (too big, or past the 300 file limit)`}
                      </p>
                      <p className="hint small">Click a box to zoom to its links. Click empty space to zoom back out.</p>
                      {graph.model.files.length === 0 ? (
                        <p className="hint">No JavaScript or TypeScript files found in this repo.</p>
                      ) : (
                        <GraphView
                          model={graph.model}
                          colors={colors}
                          hideIsolated={hideIsolated}
                          selectedPath={selected?.path}
                          onSelect={selectPath}
                        />
                      )}
                    </>
                  )}
                </>
              )}

              <Details repo={repo} file={selected} model={graph.model} onSelectPath={selectPath} />
            </section>
          </div>
        </>
      )}
    </main>
  );
}
