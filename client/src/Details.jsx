import Markdown from 'react-markdown';
import { useExplain } from './useExplain.js';

const SOURCE = /\.(js|jsx|mjs|cjs|ts|tsx|mts|cts)$/i;
const isSourcePath = (path) => SOURCE.test(path) && !/\.d\.ts$/i.test(path);

function PathList({ title, color, paths, onSelect }) {
  return (
    <div>
      <h3>
        <span className="dot" style={{ background: color }} /> {title} ({paths.length})
      </h3>
      {paths.length === 0 ? (
        <p className="none">none</p>
      ) : (
        <ul className="links">
          {paths.map((path) => (
            <li key={path}>
              <button onClick={() => onSelect(path)}>{path}</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function Details({ repo, file, model, onSelectPath }) {
  const ai = useExplain(repo, file);

  if (!file) return <p className="hint">Pick a file in the tree, or click a box in the graph.</p>;

  const isCode = model && file.path in model.importsOf;
  const canExplain = Boolean(repo) && isSourcePath(file.path);
  const imports = isCode ? model.importsOf[file.path] : [];
  const importedBy = isCode ? (model.importedBy[file.path] ?? []) : [];
  const runExplain = () => ai.explain(file, imports, importedBy);

  return (
    <div className="details">
      <h2>{file.path}</h2>
      <p>{file.size.toLocaleString()} bytes</p>

      {canExplain && (
        <div className="explain">
          {ai.status === 'idle' && (
            <button className="explain-btn" onClick={runExplain}>
              Explain this file
            </button>
          )}
          {ai.status === 'loading' && <p className="hint">Reading the file...</p>}
          {ai.status === 'error' && (
            <p className="error" role="alert">
              {ai.error}{' '}
              <button className="link" onClick={runExplain}>
                Try again
              </button>
            </p>
          )}
          {ai.status === 'ready' && (
            <div className="explain-result">
              <p className="ai-label">AI-generated, may be wrong</p>
              <div className="markdown">
                <Markdown>{ai.explanation}</Markdown>
              </div>
            </div>
          )}
        </div>
      )}

      {!model && <p className="hint">Open the Graph tab to see what this file connects to.</p>}
      {model && !isCode && <p className="hint">Not a code file, so it has no import links.</p>}
      {isCode && (
        <div className="link-lists">
          <PathList title="Imports" color="#6c7bff" paths={imports} onSelect={onSelectPath} />
          <PathList title="Imported by" color="#4ade80" paths={importedBy} onSelect={onSelectPath} />
        </div>
      )}
    </div>
  );
}
