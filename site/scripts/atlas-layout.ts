import * as dagre from '@dagrejs/dagre';
import type { extrairAtlas } from '../src/atlas-dados.ts';

type Graph = ReturnType<typeof extrairAtlas>[number];
type Point = { x: number; y: number };
export type AtlasLayout = {
  width: number;
  height: number;
  nodes: Record<string, Point>;
  edges: { points: Point[] }[];
};

// A posição é calculada no preparo do site. O navegador recebe o desenho pronto.
export function layoutAtlas(graph: Graph): AtlasLayout {
  const layout = new dagre.graphlib.Graph({ multigraph: true });
  layout.setGraph({ rankdir: 'TB', nodesep: 20, ranksep: 240, edgesep: 8, marginx: 40, marginy: 40 });
  layout.setDefaultEdgeLabel(() => ({}));
  for (const node of graph.nodes) layout.setNode(node.id, { width: 120, height: 34 });
  graph.edges.forEach((edge, index) => layout.setEdge(edge.a, edge.b, {}, String(index)));
  dagre.layout(layout);
  const nodes: Record<string, Point> = {};
  for (const node of graph.nodes) {
    const placed = layout.node(node.id) as Point;
    nodes[node.id] = { x: placed.x, y: placed.y };
  }
  const edges = graph.edges.map((edge, index) => {
    const placed = layout.edge(edge.a, edge.b, String(index)) as { points: Point[] };
    return { points: placed.points.map(point => ({ x: point.x, y: point.y })) };
  });
  const dimensions = layout.graph() as { width: number; height: number };
  return { width: dimensions.width, height: dimensions.height, nodes, edges };
}
