import { useEffect, useMemo, useState } from 'react';
import Markdown from 'react-markdown';
import { useExplain } from './useExplain.js';
import { baseName, dirName, formatBytes, isSourcePath, languageOf } from './fileInfo.js';
import { parseExplanation } from './parseExplanation.js';
import { FileIcon, SectionIcon } from './Icons.jsx';

function LinkChips({ title, color, paths, onSelect }) {
  return (
    <div className="link-group">
      <h3 className="link-heading">
        <span className="dot" style={{ background: color }} aria-hidden="true" />
        {title}
        <span className="count-pill">{paths.length}</span>
      </h3>
      {paths.length === 0 ? (
        <p className="none">None</p>
      ) : (
        <ul className="chip-list">
          {paths.map((path) => (
            <li key={path}>
              <button
                type="button"
                className="file-chip"
                onClick={() => onSelect(path)}
                title={path}
              >
                <FileIcon path={path} size={12} />
                <span>{baseName(path)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function ExplanationSkeleton() {
  return (
    <div className="explain-skeleton" role="status" aria-label="Generating explanation">
      <p className="skeleton-caption">Reading the file and drafting an explanation…</p>
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="skeleton-card">
          <div className="skeleton-line title" />
          <div className="skeleton-line" />
          <div className="skeleton-line short" />
        </div>
      ))}
    </div>
  );
}

export default function Details({ repo, file, model, graphStatus, onSelectPath }) {
  const ai = useExplain(repo, file);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setCopied(false);
  }, [file?.path]);

  const sections = useMemo(
    () => (ai.status === 'ready' ? parseExplanation(ai.explanation) : null),
    [ai.status, ai.explanation],
  );

  if (!file) {
    return (
      <aside className="inspector inspector-empty" aria-label="File inspector">
        <div className="empty-card">
          <SectionIcon kind="spark" size={20} />
          <h2>No file selected</h2>
          <p>
            Click any box in the graph or pick a file in the sidebar to inspect its connections
            and ask for a plain-English explanation.
          </p>
        </div>
      </aside>
    );
  }

  const hasGraphLinks = Boolean(model && file.path in model.importsOf);
  const canExplain = Boolean(repo) && isSourcePath(file.path);
  const imports = hasGraphLinks ? model.importsOf[file.path] : [];
  const importedBy = hasGraphLinks ? (model.importedBy[file.path] ?? []) : [];
  const runExplain = () => ai.explain(file, imports, importedBy);

  async function handleCopy() {
    if (!ai.explanation) return;
    try {
      await navigator.clipboard.writeText(ai.explanation);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  return (
    <aside className="inspector" aria-label="File inspector">
      <div className="inspector-header">
        <div className="file-title-row">
          <FileIcon path={file.path} size={16} />
          <h2 className="mono" title={file.path}>{baseName(file.path)}</h2>
        </div>
        <p className="folder-path mono" title={file.path}>
          {dirName(file.path)}
        </p>

        <div className="badge-row">
          <span className="badge imports-badge">{imports.length} imports</span>
          <span className="badge imported-by-badge">{importedBy.length} imported by</span>
          <span className="badge">{formatBytes(file.size)}</span>
          <span className="badge">{languageOf(file.path)}</span>
        </div>
      </div>

      {canExplain && (
        <div className="explain-section">
          {ai.status === 'idle' && (
            <button type="button" className="primary-btn explain-cta" onClick={runExplain}>
              <SectionIcon kind="spark" size={15} />
              <span>Explain this file</span>
            </button>
          )}

          {ai.status === 'loading' && <ExplanationSkeleton />}

          {ai.status === 'error' && (
            <div className="error-card" role="alert">
              <p>{ai.error}</p>
              <button type="button" className="ghost-btn" onClick={runExplain}>
                Try again
              </button>
            </div>
          )}

          {ai.status === 'ready' && (
            <div className="explain-result">
              <div className="explain-meta-bar">
                <span className="ai-label">AI-generated, may be wrong</span>
                <button type="button" className="copy-btn" onClick={handleCopy}>
                  <SectionIcon kind={copied ? 'check' : 'copy'} size={13} />
                  <span>{copied ? 'Copied' : 'Copy'}</span>
                </button>
              </div>

              {sections ? (
                <div className="explanation-cards">
                  {sections.map(({ key, title, body }) => (
                    <article key={key} className={`explain-card card-${key}`}>
                      <h3>
                        <SectionIcon kind={key} size={14} />
                        <span>{title}</span>
                      </h3>
                      <div className="markdown">
                        <Markdown>{body}</Markdown>
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <div className="explain-card">
                  <div className="markdown">
                    <Markdown>{ai.explanation}</Markdown>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {!canExplain && (
        <p className="hint-card">
          AI explanations currently support JavaScript and TypeScript files.
        </p>
      )}

      {hasGraphLinks ? (
        <div className="links-section">
          <LinkChips title="Imports" color="#6c7bff" paths={imports} onSelect={onSelectPath} />
          <LinkChips title="Imported by" color="#4ade80" paths={importedBy} onSelect={onSelectPath} />
        </div>
      ) : graphStatus === 'loading' ? (
        <p className="inspector-note">Loading import connections…</p>
      ) : model ? (
        <p className="inspector-note">This file isn’t part of the JS/TS import graph.</p>
      ) : null}
    </aside>
  );
}
