import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  MarkerType,
  useReactFlow,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { layout, NODE_W, NODE_H } from './layout.js';
import { folderOf } from './colors.js';
import { relatedTo } from './graphModel.js';
import { baseName, middleTruncate } from './fileInfo.js';
import { FileIcon, SectionIcon } from './Icons.jsx';

const IMPORTS = '#6c7bff'; // selected file -> what it imports
const IMPORTED_BY = '#4ade80'; // what imports the selected file -> selected file
const QUIET = '#3a4056';

function prefersReducedMotion() {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  );
}

// Zooms in on the selected file and its neighbours, or back out to show everything.
// Lives inside <ReactFlow> so it can use the viewport API.
function Refocus({ ready, ids, resetNonce, containerRef }) {
  const { fitView } = useReactFlow();
  const key = ids ? ids.join('|') : '';

  useEffect(() => {
    if (!ready) return;
    fitView({
      nodes: ids ? ids.map((id) => ({ id })) : undefined,
      duration: prefersReducedMotion() ? 0 : 320,
      padding: ids ? 0.34 : 0.22,
      maxZoom: ids ? 1.15 : 1.02,
    });
    // ids only changes when key does
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, key, resetNonce]);

  useEffect(() => {
    if (!ready || !containerRef.current || typeof ResizeObserver === 'undefined') return;
    let timer;
    const observer = new ResizeObserver(() => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        fitView({
          nodes: ids ? ids.map((id) => ({ id })) : undefined,
          duration: 0,
          padding: ids ? 0.34 : 0.22,
          maxZoom: ids ? 1.15 : 1.02,
        });
      }, 120);
    });
    observer.observe(containerRef.current);
    return () => {
      clearTimeout(timer);
      observer.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, key, containerRef]);

  return null;
}

function SearchBox({ paths, onPick }) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return paths.filter((p) => p.toLowerCase().includes(q)).slice(0, 8);
  }, [paths, query]);

  useEffect(() => {
    const onDocClick = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  function choose(path) {
    onPick(path);
    setQuery(baseName(path));
    setOpen(false);
  }

  function handleKeyDown(e) {
    if (e.key === 'Escape') {
      setOpen(false);
    } else if (e.key === 'Enter' && matches.length > 0) {
      e.preventDefault();
      choose(matches[0]);
    }
  }

  return (
    <div className="graph-search" ref={wrapRef}>
      <span className="search-icon" aria-hidden="true">
        <SectionIcon kind="search" size={14} />
      </span>
      <input
        type="search"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={handleKeyDown}
        placeholder="Find a file in the graph…"
        aria-label="Search files in the graph"
        aria-expanded={open && matches.length > 0}
        aria-autocomplete="list"
      />
      {open && query.trim() && (
        <ul className="search-results" role="listbox">
          {matches.length === 0 ? (
            <li className="search-empty">No matching files</li>
          ) : (
            matches.map((path) => (
              <li key={path} role="option">
                <button type="button" onClick={() => choose(path)} title={path}>
                  <FileIcon path={path} size={13} />
                  <span className="search-name">{baseName(path)}</span>
                  <span className="search-path">{path}</span>
                </button>
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  );
}

export default function GraphView(props) {
  // A fresh canvas whenever the set of boxes changes, so it re-fits and starts "not ready"
  const { model, hideIsolated } = props;
  return <Canvas key={`${model.files.length}:${model.edges.length}:${hideIsolated}`} {...props} />;
}

function Canvas({ model, colors, hideIsolated, onToggleIsolated, selectedPath, onSelect, stats }) {
  const [ready, setReady] = useState(false);
  const [hoveredPath, setHoveredPath] = useState(null);
  const [resetNonce, setResetNonce] = useState(0);
  const frameRef = useRef(null);

  const paths = useMemo(
    () => model.files.map((f) => f.path).filter((p) => !hideIsolated || model.connected.has(p)),
    [model, hideIsolated],
  );

  // Only redo the layout when the set of files changes, not on every click
  const positions = useMemo(() => layout(paths, model.edges), [paths, model]);

  const activePath = selectedPath ?? hoveredPath;
  const isHoverPreview = !selectedPath && Boolean(hoveredPath);
  const related = useMemo(
    () => (activePath ? relatedTo(model, activePath) : null),
    [model, activePath],
  );
  const visibleSelectedRelated = useMemo(() => {
    if (!selectedPath) return [];
    return [...relatedTo(model, selectedPath)].filter((p) => positions[p]);
  }, [model, selectedPath, positions]);

  const handleReset = useCallback(() => {
    onSelect(null);
    setHoveredPath(null);
    setResetNonce((n) => n + 1);
  }, [onSelect]);

  const nodes = useMemo(
    () =>
      paths.map((path) => {
        const color = colors.get(folderOf(path));
        const isSelected = path === selectedPath;
        const isHovered = path === hoveredPath;
        const isDimmed = related && !related.has(path);
        const label = middleTruncate(baseName(path), 22);

        return {
          id: path,
          position: positions[path],
          sourcePosition: 'right',
          targetPosition: 'left',
          data: {
            label: (
              <span className="node-label" title={path}>
                {label}
              </span>
            ),
          },
          style: {
            width: NODE_W,
            height: NODE_H,
            padding: '0 12px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            overflow: 'hidden',
            borderRadius: 10,
            border: `${isSelected ? 2 : 1.25}px solid ${color}`,
            background: isSelected ? color : isHovered ? '#202435' : '#161923',
            color: isSelected ? '#0d0f15' : '#eef0f6',
            fontFamily: "'JetBrains Mono', ui-monospace, monospace",
            fontSize: 13,
            fontWeight: isSelected ? 600 : 500,
            boxShadow: isSelected
              ? `0 0 0 3px rgba(108, 123, 255, 0.28)`
              : isHovered
                ? `0 4px 16px rgba(0, 0, 0, 0.45)`
                : '0 1px 4px rgba(0, 0, 0, 0.3)',
            opacity: isDimmed ? (isHoverPreview ? 0.35 : 0.22) : 1,
            transition: prefersReducedMotion() ? 'none' : 'opacity 140ms ease, background 140ms ease',
            cursor: 'pointer',
          },
        };
      }),
    [paths, colors, positions, selectedPath, hoveredPath, related, isHoverPreview],
  );

  const edges = useMemo(
    () =>
      model.edges
        .filter((e) => positions[e.source] && positions[e.target])
        .map((e) => {
          const color = !activePath
            ? QUIET
            : e.source === activePath
              ? IMPORTS
              : e.target === activePath
                ? IMPORTED_BY
                : QUIET;
          const highlighted = activePath && color !== QUIET;
          const dimmed = activePath && color === QUIET;
          return {
            id: e.id,
            source: e.source,
            target: e.target,
            markerEnd: { type: MarkerType.ArrowClosed, color, width: 14, height: 14 },
            style: {
              stroke: color,
              strokeWidth: highlighted ? (isHoverPreview ? 1.8 : 2.1) : 1.15,
              opacity: dimmed ? (isHoverPreview ? 0.16 : 0.1) : highlighted ? 0.95 : 0.55,
            },
          };
        }),
    [model.edges, positions, activePath, isHoverPreview],
  );

  const nodeColor = useCallback(
    (node) => colors.get(folderOf(node.id)) ?? '#6c7bff',
    [colors],
  );

  return (
    <div className="graph-panel">
      <div className="graph-toolbar">
        <SearchBox paths={paths} onPick={onSelect} />
        <div className="graph-actions">
          <label className="toggle-chip">
            <input
              type="checkbox"
              checked={hideIsolated}
              onChange={(e) => onToggleIsolated(e.target.checked)}
            />
            <span>Hide isolated</span>
          </label>
          <button type="button" className="ghost-btn" onClick={handleReset}>
            <SectionIcon kind="reset" size={14} />
            <span>Reset view</span>
          </button>
        </div>
      </div>

      <div className="legend-bar" aria-label="Graph legend">
        <span className="legend-item">
          <span className="legend-box" aria-hidden="true" /> file
        </span>
        <span className="legend-item">
          <span className="legend-arrow imports" aria-hidden="true">→</span> imports
        </span>
        <span className="legend-item">
          <span className="legend-arrow imported-by" aria-hidden="true">→</span> imported by
        </span>
        <span className="legend-divider" aria-hidden="true" />
        <span className="legend-label">Folder:</span>
        <span className="legend-folders">
          {[...colors].map(([folder, color]) => (
            <span key={folder} className="legend-item">
              <span className="dot" style={{ background: color }} aria-hidden="true" />
              {folder}
            </span>
          ))}
        </span>
        {stats && <span className="legend-stats">{stats}</span>}
      </div>

      <div className="graph-frame" ref={frameRef}>
        <ReactFlow
          nodes={nodes}
          edges={edges}
          forceColorMode="dark"
          fitView
          minZoom={0.08}
          maxZoom={1.8}
          nodesDraggable={false}
          nodesConnectable={false}
          onInit={() => setReady(true)}
          onNodeClick={(_, node) => onSelect(node.id)}
          onNodeMouseEnter={(_, node) => setHoveredPath(node.id)}
          onNodeMouseLeave={() => setHoveredPath(null)}
          onPaneClick={() => onSelect(null)}
        >
          <Refocus
            ready={ready}
            ids={visibleSelectedRelated.length ? visibleSelectedRelated : null}
            resetNonce={resetNonce}
            containerRef={frameRef}
          />
          <Background color="#23283a" gap={22} size={1.2} />
          <Controls showInteractive={false} />
          <MiniMap
            nodeColor={nodeColor}
            maskColor="rgba(13, 15, 21, 0.72)"
            style={{ width: 136, height: 88 }}
            pannable
            zoomable
          />
        </ReactFlow>

        {!selectedPath && (
          <div className="graph-empty-hint" aria-live="polite">
            Click any box to see what it does.
          </div>
        )}
      </div>
    </div>
  );
}
