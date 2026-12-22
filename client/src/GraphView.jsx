import { useEffect, useMemo, useState } from 'react';
import {
  ReactFlow,
  Background,
  Controls,
  MarkerType,
  useReactFlow,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { layout, NODE_W, NODE_H } from './layout.js';
import { folderOf } from './colors.js';
import { relatedTo } from './graphModel.js';

const IMPORTS = '#6c7bff'; // selected file -> what it imports
const IMPORTED_BY = '#4ade80'; // what imports the selected file -> selected file
const QUIET = '#4a5068';

const baseName = (path) => path.split('/').pop();

// Zooms in on the selected file and its neighbours, or back out to show everything.
// Lives inside <ReactFlow> so it can use the viewport.
function Refocus({ ready, ids }) {
  const { fitView } = useReactFlow();
  const key = ids ? ids.join('|') : '';

  useEffect(() => {
    if (!ready) return;
    fitView({
      nodes: ids ? ids.map((id) => ({ id })) : undefined,
      duration: 350,
      padding: 0.3,
      maxZoom: 1.1,
    });
    // ids only changes when key does
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, key]);

  return null;
}

export default function GraphView(props) {
  // A fresh canvas whenever the set of boxes changes, so it re-fits and starts "not ready"
  const { model, hideIsolated } = props;
  return <Canvas key={`${model.files.length}:${model.edges.length}:${hideIsolated}`} {...props} />;
}

function Canvas({ model, colors, hideIsolated, selectedPath, onSelect }) {
  const [ready, setReady] = useState(false);
  const paths = useMemo(
    () => model.files.map((f) => f.path).filter((p) => !hideIsolated || model.connected.has(p)),
    [model, hideIsolated],
  );

  // Only redo the layout when the set of files changes, not on every click
  const positions = useMemo(() => layout(paths, model.edges), [paths, model]);

  const related = selectedPath ? relatedTo(model, selectedPath) : null;
  const visibleRelated = related ? [...related].filter((p) => positions[p]) : [];

  const nodes = paths.map((path) => {
    const color = colors.get(folderOf(path));
    const isSelected = path === selectedPath;
    return {
      id: path,
      position: positions[path],
      sourcePosition: 'right',
      targetPosition: 'left',
      data: { label: <span title={path}>{baseName(path)}</span> },
      style: {
        width: NODE_W,
        height: NODE_H,
        padding: '0 8px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
        whiteSpace: 'nowrap',
        textOverflow: 'ellipsis',
        fontSize: 12,
        borderRadius: 8,
        border: `1px solid ${color}`,
        background: isSelected ? color : '#171a23',
        color: isSelected ? '#0f1117' : '#e6e8ee',
        fontWeight: isSelected ? 700 : 400,
        opacity: related && !related.has(path) ? 0.25 : 1,
      },
    };
  });

  const edges = model.edges
    .filter((e) => positions[e.source] && positions[e.target])
    .map((e) => {
      const color = !selectedPath
        ? QUIET
        : e.source === selectedPath
          ? IMPORTS
          : e.target === selectedPath
            ? IMPORTED_BY
            : QUIET;
      const dimmed = selectedPath && color === QUIET;
      return {
        id: e.id,
        source: e.source,
        target: e.target,
        markerEnd: { type: MarkerType.ArrowClosed, color, width: 14, height: 14 },
        style: { stroke: color, strokeWidth: dimmed ? 1 : 1.6, opacity: dimmed ? 0.12 : 0.9 },
      };
    });

  return (
    <div className="graph">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        forceColorMode="dark"
        fitView
        minZoom={0.1}
        nodesDraggable={false}
        nodesConnectable={false}
        onInit={() => setReady(true)}
        onNodeClick={(_, node) => onSelect(node.id)}
        onPaneClick={() => onSelect(null)}
      >
        <Refocus ready={ready} ids={visibleRelated.length ? visibleRelated : null} />
        <Background color="#2c3040" />
        <Controls showInteractive={false} />
      </ReactFlow>
    </div>
  );
}
