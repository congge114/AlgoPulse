import { createGridGraph, gridCellId } from '../../core/tracer/graph/graphInput';
import type { GraphInput } from '../../core/tracer/graph/graphInput';
import type { GraphEdge } from '../../core/types/graph';

function graph(
  labels: readonly string[], points: readonly (readonly [number, number])[],
  edges: readonly (readonly [string, string, number])[], directed: boolean,
): GraphInput {
  return {
    mode: 'graph', startNodeId: labels[0]!, targetNodeId: labels[labels.length - 1]!,
    nodes: labels.map((label, index) => ({
      id: label, label, x: points[index]![0], y: points[index]![1],
    })),
    edges: edges.map(([source, target, weight], index): GraphEdge => ({
      id: `edge-${index}`, source, target, weight, capacity: weight, directed,
    })),
  };
}

export function weightedPreset(): GraphInput {
  return graph(['A', 'B', 'C', 'D', 'E', 'F'],
    [[45, 212], [212, 70], [212, 350], [478, 70], [478, 350], [675, 212]],
    [['A', 'B', 4], ['A', 'C', 2], ['B', 'C', 1], ['B', 'D', 5], ['C', 'D', 8],
      ['C', 'E', 10], ['D', 'E', 2], ['D', 'F', 6], ['E', 'F', 3]], false);
}

export function flowPreset(): GraphInput {
  return graph(['S', 'A', 'B', 'C', 'D', 'T'],
    [[45, 210], [218, 55], [218, 365], [486, 55], [486, 365], [675, 210]],
    [['S', 'A', 16], ['S', 'B', 13], ['A', 'B', 10], ['B', 'A', 4], ['A', 'C', 12],
      ['C', 'B', 9], ['B', 'D', 14], ['D', 'C', 7], ['C', 'T', 20], ['D', 'T', 4]], true);
}

export function obstaclePreset(): GraphInput {
  const walls = [[0, 4], [1, 4], [2, 4], [3, 4], [4, 4], [4, 5], [4, 6],
    [2, 8], [3, 8], [4, 8], [5, 8], [6, 8], [7, 8]];
  return createGridGraph(8, 12, new Set(walls.map(([row, col]) => gridCellId(row!, col!))));
}
