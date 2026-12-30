import dagre from '@dagrejs/dagre';

export const NODE_W = 218;
export const NODE_H = 40;

// Works out where each file sits. Files that import others go on the left,
// so the arrows read left to right. Returns { path: { x, y } }.
export function layout(paths, edges) {
  const graph = new dagre.graphlib.Graph();
  graph.setGraph({ rankdir: 'LR', nodesep: 14, ranksep: 88 });
  graph.setDefaultEdgeLabel(() => ({}));

  paths.forEach((path) => graph.setNode(path, { width: NODE_W, height: NODE_H }));
  edges.forEach((e) => graph.setEdge(e.source, e.target));
  dagre.layout(graph);

  const positions = {};
  for (const path of paths) {
    const { x, y } = graph.node(path); // dagre gives the centre, React Flow wants the corner
    positions[path] = { x: x - NODE_W / 2, y: y - NODE_H / 2 };
  }
  return positions;
}
