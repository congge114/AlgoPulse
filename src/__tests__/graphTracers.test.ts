import { describe, expect, it } from 'vitest';
import { traceAStar } from '../core/tracer/graph/astar';
import { traceDijkstra } from '../core/tracer/graph/dijkstra';
import { createGridGraph } from '../core/tracer/graph/graphInput';
import type { GraphInput } from '../core/tracer/graph/graphInput';
import { traceMaxFlow } from '../core/tracer/graph/maxFlow';

function makeGraph(edges: readonly (readonly [string, string, number])[], directed = true): GraphInput {
  const ids = [...new Set(edges.flatMap(([source, target]) => [source, target]))];
  return {
    mode: 'graph', startNodeId: 'S', targetNodeId: 'T',
    nodes: ids.map((id, index) => ({ id, label: id, x: index * 100, y: index % 2 * 100 })),
    edges: edges.map(([source, target, weight], index) => ({ source, target, weight, directed, id: String(index) })),
  };
}

describe('Dijkstra', () => {
  it.each([
    { directed: true, distance: 7, path: ['S', 'A', 'T'] },
    { directed: false, distance: 4, path: ['S', 'A', 'B', 'T'] },
  ])('finds the optimal path with directed=$directed', ({ directed, distance, path }) => {
    const graph = makeGraph([['S', 'A', 2], ['A', 'T', 5], ['B', 'A', 1], ['B', 'T', 1], ['S', 'T', 10]], directed);
    const trace = traceDijkstra(graph);
    const final = trace.at(-1)!;
    expect(final.state.distances.T).toBe(distance);
    expect(final.highlights.pathIds).toEqual(path);
    expect(final.state.parents.T).toBe(path.at(-2));
    expect(trace[0]?.auxStructures[0]).toMatchObject({
      kind: 'min-heap', items: [{ id: 'S', value: 0 }],
    });
    expect(trace.every(({ codeLine }) => codeLine > 0)).toBe(true);
    expect(traceDijkstra(graph)).toStrictEqual(trace);
    expect(graph.edges[0]).not.toHaveProperty('flow');
  });
});

describe('A*', () => {
  it.each(['manhattan', 'euclidean'] as const)('finds an optimal detour with the %s heuristic', (heuristic) => {
    const obstacles = new Set(['0,2', '1,2', '2,2', '3,2']);
    const graph = { ...createGridGraph(5, 6, obstacles), targetNodeId: '0,5' };
    const trace = traceAStar(graph, heuristic);
    const last = trace.at(-1)!;
    expect(last.state.distances['0,5']).toBe(13);
    expect(last.state.fScores?.['0,5']).toBe(13);
    expect(last.highlights.pathIds).toHaveLength(14);
    expect(last.highlights.pathIds.every((id) => !obstacles.has(id))).toBe(true);
    expect(trace.some((step) => step.highlights.frontierIds.length > 0)).toBe(true);
    expect(last.highlights.visitedIds).toContain('0,5');
    expect(traceAStar(graph, heuristic)).toStrictEqual(trace);
  });

  it('keeps the heuristic admissible on an arbitrarily positioned weighted graph', () => {
    const graph = makeGraph([['S', 'T', 8], ['S', 'A', 1], ['A', 'T', 1]]);
    const distant = { ...graph, nodes: graph.nodes.map((node) => node.id === 'A' ? { ...node, x: 10_000 } : node) };
    expect(traceAStar(distant).at(-1)?.highlights.pathIds).toEqual(['S', 'A', 'T']);
  });

  it('reports an unreachable target', () => {
    const graph = createGridGraph(2, 2, new Set(['0,1', '1,0']));
    const last = traceAStar(graph).at(-1)!;
    expect(last.state.distances['1,1']).toBeNull();
    expect(last.highlights.pathIds).toEqual([]);
  });
});

describe('Edmonds–Karp', () => {
  it('computes max flow 23 on the classic six-node network', () => {
    const graph = makeGraph([
      ['S', 'A', 16], ['S', 'B', 13], ['A', 'B', 10], ['B', 'A', 4], ['A', 'C', 12],
      ['C', 'B', 9], ['B', 'D', 14], ['D', 'C', 7], ['C', 'T', 20], ['D', 'T', 4],
    ]);
    const trace = traceMaxFlow(graph);
    const last = trace.at(-1)!;
    expect(last.state.totalFlow).toBe(23);
    expect(trace.some(({ state, highlights }) => (state.bottleneckFlow ?? 0) > 0 &&
      highlights.activeEdgeIds.length > 0 && highlights.pathIds[0] === 'S')).toBe(true);
    for (const edge of last.state.edges) {
      expect(edge.flow).toBeGreaterThanOrEqual(0);
      expect(edge.flow).toBeLessThanOrEqual(edge.capacity!);
    }
    for (const { id } of graph.nodes) {
      const netOutflow = last.state.edges.reduce((balance, edge) => balance +
        (edge.source === id ? edge.flow! : 0) - (edge.target === id ? edge.flow! : 0), 0);
      expect(netOutflow).toBe(id === 'S' ? 23 : id === 'T' ? -23 : 0);
    }
    expect(traceMaxFlow(graph)).toStrictEqual(trace);
  });

  it('uses reverse residual arcs to cancel earlier flow', () => {
    const graph = makeGraph([
      ['S', 'U', 1], ['S', 'V', 1], ['U', 'A', 1], ['U', 'B', 1],
      ['V', 'A', 1], ['A', 'T', 1], ['B', 'T', 1],
    ]);
    const trace = traceMaxFlow(graph);
    expect(trace.some(({ highlights }) => highlights.pathIds.join(',') === 'S,V,A,U,B,T')).toBe(true);
    expect(trace.at(-1)?.state.totalFlow).toBe(2);
    expect(trace.at(-1)?.state.edges.find(({ source, target }) => source === 'U' && target === 'A')?.flow).toBe(0);
  });
});
