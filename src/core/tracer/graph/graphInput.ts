import type { GraphEdge, GraphNode, GraphState } from '../../types/graph';

export type GraphInput = Pick<GraphState, 'mode' | 'gridSize' | 'nodes' | 'edges' | 'startNodeId' | 'targetNodeId'>;

export function validateGraph(input: GraphInput): Map<string, GraphNode> {
  const nodes = new Map(input.nodes.map((node) => [node.id, node]));
  if (nodes.size !== input.nodes.length || new Set(input.edges.map((edge) => edge.id)).size !== input.edges.length) {
    throw new RangeError('Graph node and edge IDs must be unique');
  }
  if (!nodes.has(input.startNodeId) || !nodes.has(input.targetNodeId)) {
    throw new RangeError('Both endpoints must exist in the graph');
  }
  if (input.nodes.some((node) => !Number.isFinite(node.x) || !Number.isFinite(node.y))) {
    throw new RangeError('Node coordinates must be finite');
  }
  for (const edge of input.edges) {
    if (!nodes.has(edge.source) || !nodes.has(edge.target)) {
      throw new RangeError('Every edge must connect existing nodes');
    }
  }
  return nodes;
}

export function reconstructPath(
  parents: Readonly<Record<string, string | null>>,
  target: string,
): string[] {
  const path: string[] = [];
  for (let id: string | null = target; id !== null; id = parents[id] ?? null) {
    path.push(id);
  }
  return path.reverse();
}

export function gridCellId(row: number, col: number): string {
  return `${row},${col}`;
}

export function createGridGraph(
  rows: number,
  cols: number,
  obstacles: ReadonlySet<string> = new Set(),
): GraphInput {
  if (!Number.isSafeInteger(rows) || !Number.isSafeInteger(cols) || rows < 1 || cols < 1) {
    throw new RangeError('Grid dimensions must be positive integers');
  }
  const startNodeId = gridCellId(0, 0);
  const targetNodeId = gridCellId(rows - 1, cols - 1);
  const nodes: GraphNode[] = [];
  const edges: GraphEdge[] = [];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const id = gridCellId(row, col);
      nodes.push({
        id, label: id, x: col, y: row, gridPos: { row, col },
        isObstacle: id !== startNodeId && id !== targetNodeId && obstacles.has(id),
      });
      for (const neighbor of [
        col + 1 < cols ? gridCellId(row, col + 1) : null,
        row + 1 < rows ? gridCellId(row + 1, col) : null,
      ]) {
        if (neighbor !== null) {
          edges.push({ id: `${id}/${neighbor}`, source: id, target: neighbor, weight: 1, directed: false });
        }
      }
    }
  }
  return { mode: 'grid', gridSize: { rows, cols }, nodes, edges, startNodeId, targetNodeId };
}
