import type { NumericRule } from '../NumericRule';
import type { GraphNode, HeuristicType } from '../../types/graph';
import type { StepSnapshot } from '../../types/snapshot';
import { TracerContext } from '../TracerContext';
import { MinHeap } from './MinHeap';
import { reconstructPath, validateGraph } from './graphInput';
import type { GraphInput } from './graphInput';

type GraphSnapshot = Extract<StepSnapshot, { kind: 'graph' }>;

export function traceShortestPath(
  input: GraphInput, heuristic?: HeuristicType, maxSteps?: number, rule?: NumericRule,
): readonly GraphSnapshot[] {
  const nodes = validateGraph(input);
  const { startNodeId: start, targetNodeId: target } = input;
  const goal = nodes.get(target)!;
  const adjacency = new Map(input.nodes.map(({ id }) => [id, [] as { to: string; id: string; weight: number }[]]));
  const metric = (from: GraphNode, to: GraphNode) => heuristic === 'manhattan'
    ? Math.abs(from.x - to.x) + Math.abs(from.y - to.y)
    : Math.hypot(from.x - to.x, from.y - to.y);
  let scale = Infinity;
  for (const edge of input.edges) {
    if (!Number.isFinite(edge.weight) || edge.weight < 0) {
      throw new RangeError('Shortest path edge weights must be finite and non-negative');
    }
    const from = nodes.get(edge.source)!;
    const to = nodes.get(edge.target)!;
    if (from.isObstacle || to.isObstacle) continue;
    adjacency.get(from.id)!.push({ to: to.id, id: edge.id, weight: edge.weight });
    if (!edge.directed) adjacency.get(to.id)!.push({ to: from.id, id: edge.id, weight: edge.weight });
    if (heuristic) {
      const distance = metric(from, to);
      if (distance > 0) scale = Math.min(scale, edge.weight / distance);
    }
  }

  // Scale the metric so its change across any edge is at most that edge's weight.
  const scaledEstimate = (id: string) => {
    if (!heuristic || !Number.isFinite(scale) || scale === 0) return 0;
    const distance = scale * metric(nodes.get(id)!, goal);
    return Number.isFinite(distance) ? distance : 0;
  };
  const estimate = (id: string) => {
    const value = scaledEstimate(id);
    if (!heuristic || !rule) return value;
    const node = nodes.get(id)!;
    return rule.evaluate(value, Math.abs(node.x - goal.x), Math.abs(node.y - goal.y));
  };
  const distances: Record<string, number | null> = Object.fromEntries(input.nodes.map(({ id }) => [id, null]));
  const scores = { ...distances };
  const parents: Record<string, string | null> = Object.fromEntries(input.nodes.map(({ id }) => [id, null]));
  const parentEdges = new Map<string, string>();
  const visited = new Set<string>();
  const heap = new MinHeap();
  const tracer = new TracerContext(maxSteps);

  function emit(codeLine: number, annotation: string, active?: string, edge?: string, path: string[] = []): void {
    tracer.emit({
      kind: 'graph', codeLine: rule ? (codeLine === 6 || (codeLine === 1 && heuristic) ? rule.line : 0) : codeLine, annotation,
      state: {
        ...input, algorithm: heuristic ? 'astar' : 'dijkstra', heuristic, distances, parents,
        ...(heuristic ? { fScores: scores } : {}),
      },
      variables: [
        { name: 'current', value: active ?? null },
        { name: 'distance', value: active === undefined ? null : distances[active] },
        ...(heuristic ? [{ name: 'f = g + h', value: active === undefined ? null : scores[active] }] : []),
        { name: 'visited', value: visited.size },
      ],
      auxStructures: [{
        kind: 'min-heap', title: heuristic ? 'Frontier · f-score' : 'Frontier · distance',
        items: heap.entries.map(({ id, priority }, index) => ({
          id, label: nodes.get(id)!.label, value: priority, highlight: index === 0 ? 'active' : 'none',
        })),
      }],
      highlights: {
        activeIds: active === undefined ? [] : [active],
        visitedIds: [...visited], frontierIds: heap.entries.map(({ id }) => id), pathIds: path,
        activeEdgeIds: edge === undefined
          ? path.slice(1).flatMap((id) => { const link = parentEdges.get(id); return link === undefined ? [] : [link]; })
          : [edge],
      },
    });
  }

  if (!nodes.get(start)!.isObstacle && !goal.isObstacle) {
    distances[start] = 0;
    scores[start] = estimate(start);
    heap.upsert(start, scores[start]);
  }
  emit(1, `Initialize the frontier at ${nodes.get(start)!.label}.`);
  for (let entry = heap.pop(); entry; entry = heap.pop()) {
    const current = entry.id;
    const distance = distances[current]!;
    visited.add(current);
    emit(3, `Visit ${nodes.get(current)!.label} at distance ${distance}.`, current);
    if (current === target) {
      emit(8, `Shortest path distance: ${distance}.`, current, undefined, reconstructPath(parents, target));
      return tracer.snapshots.filter((step): step is GraphSnapshot => step.kind === 'graph');
    }
    for (const edge of adjacency.get(current)!) {
      if (visited.has(edge.to)) continue;
      const weight = !heuristic && rule ? rule.evaluate(edge.weight, distance) : edge.weight;
      if (weight < 0) throw new RangeError('Edge cost must be non-negative');
      const candidate = distance + weight;
      if (candidate >= (distances[edge.to] ?? Infinity)) continue;
      distances[edge.to] = candidate;
      const priority = candidate + estimate(edge.to);
      scores[edge.to] = priority;
      parents[edge.to] = current;
      parentEdges.set(edge.to, edge.id);
      heap.upsert(edge.to, priority);
      emit(6, `Update ${nodes.get(edge.to)!.label} to distance ${candidate}.`, edge.to, edge.id);
    }
  }
  emit(9, 'The target is unreachable.');
  return tracer.snapshots.filter((step): step is GraphSnapshot => step.kind === 'graph');
}
