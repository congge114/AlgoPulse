import type { NumericRule } from '../NumericRule';
import type { StepSnapshot } from '../../types/snapshot';
import { TracerContext } from '../TracerContext';
import { reconstructPath, validateGraph } from './graphInput';
import type { GraphInput } from './graphInput';

type GraphSnapshot = Extract<StepSnapshot, { kind: 'graph' }>;
interface Arc { readonly to: string; readonly edge: number; readonly direction: 1 | -1 }

export function traceMaxFlow(input: GraphInput, maxSteps?: number, rule?: NumericRule): readonly GraphSnapshot[] {
  const nodes = validateGraph(input);
  const { startNodeId: source, targetNodeId: sink } = input;
  const adjacency = new Map(input.nodes.map(({ id }) => [id, [] as Arc[]]));
  const capacities = input.edges.map((edge, index) => {
    const capacity = edge.capacity ?? edge.weight;
    if (!Number.isFinite(capacity) || capacity < 0) {
      throw new RangeError('Flow capacities must be finite and non-negative');
    }
    if (!nodes.get(edge.source)!.isObstacle && !nodes.get(edge.target)!.isObstacle) {
      adjacency.get(edge.source)!.push({ to: edge.target, edge: index, direction: 1 });
      adjacency.get(edge.target)!.push({ to: edge.source, edge: index, direction: -1 });
    }
    return capacity;
  });
  const flows = capacities.map(() => 0);
  const tracer = new TracerContext(maxSteps);
  let totalFlow = 0;
  let distances: Record<string, number | null> = {};
  let parents: Record<string, string | null> = {};
  let visited = new Set<string>();
  let frontier: string[] = [];

  function residual(arc: Arc): number {
    const capacity = capacities[arc.edge]!;
    const flow = flows[arc.edge]!;
    if (arc.direction === 1) return capacity - flow;
    return input.edges[arc.edge]!.directed ? flow : capacity + flow;
  }

  function emit(
    codeLine: number, annotation: string, active?: string, path: readonly string[] = [],
    links: readonly Arc[] = [], bottleneckFlow = 0,
  ): void {
    tracer.emit({
      kind: 'graph', codeLine: rule ? (codeLine === 6 || codeLine === 8 ? rule.line : 0) : codeLine, annotation,
      state: {
        ...input, algorithm: 'max-flow', distances, parents, totalFlow, bottleneckFlow,
        edges: input.edges.map((edge, index) => ({ ...edge, capacity: capacities[index]!, flow: flows[index]! })),
      },
      variables: [
        { name: 'totalFlow', value: totalFlow, changed: codeLine === 8 },
        { name: 'bottleneck', value: bottleneckFlow },
      ],
      auxStructures: [{
        kind: 'queue', title: 'Residual BFS queue',
        items: frontier.map((id) => ({ id, label: nodes.get(id)!.label, value: distances[id] ?? 0 })),
      }],
      highlights: {
        activeIds: active === undefined ? [] : [active], visitedIds: [...visited], frontierIds: frontier,
        pathIds: path, activeEdgeIds: links.map(({ edge }) => input.edges[edge]!.id),
      },
    });
  }

  while (true) {
    distances = Object.fromEntries(input.nodes.map(({ id }) => [id, null]));
    parents = Object.fromEntries(input.nodes.map(({ id }) => [id, null]));
    visited = new Set();
    frontier = [];
    if (source === sink || nodes.get(source)!.isObstacle || nodes.get(sink)!.isObstacle) {
      emit(9, 'Maximum flow: 0.');
      break;
    }
    distances[source] = 0;
    const incoming = new Map<string, Arc>();
    const queue = [source];
    frontier = queue.slice();
    emit(2, 'Start a breadth-first search in the residual graph.');

    for (let head = 0; head < queue.length && !incoming.has(sink); head++) {
      const current = queue[head]!;
      visited.add(current);
      for (const arc of adjacency.get(current)!) {
        if (distances[arc.to] !== null || residual(arc) <= 0) continue;
        distances[arc.to] = distances[current]! + 1;
        parents[arc.to] = current;
        incoming.set(arc.to, arc);
        queue.push(arc.to);
        if (arc.to === sink) break;
      }
      frontier = queue.slice(head + 1);
      emit(4, `Explore residual neighbors of ${nodes.get(current)!.label}.`, current);
    }

    if (!incoming.has(sink)) {
      emit(9, `Maximum flow: ${totalFlow}.`);
      break;
    }
    const path = reconstructPath(parents, sink);
    const links = path.slice(1).map((id) => incoming.get(id)!);
    const bottleneck = links.reduce((min, arc) => Math.min(min, residual(arc)), Infinity);
    const amount = rule?.evaluate(bottleneck, totalFlow, links.length) ?? bottleneck;
    if (!(amount > 0 && amount <= bottleneck) || totalFlow + amount === totalFlow) {
      throw new RangeError('Augmentation must increase the flow and stay within the bottleneck');
    }
    emit(6, `Augmenting path with bottleneck ${bottleneck}.`, sink, path, links, bottleneck);
    for (const arc of links) {
      const remaining = residual(arc);
      const capacity = capacities[arc.edge]!;
      const edge = input.edges[arc.edge]!;
      flows[arc.edge] = remaining === amount
        ? (arc.direction === 1 ? capacity : edge.directed ? 0 : -capacity)
        : flows[arc.edge]! + arc.direction * amount;
    }
    totalFlow += amount;
    emit(8, `Send ${amount} units. Total flow: ${totalFlow}.`, sink, path, links, bottleneck);
  }
  return tracer.snapshots.filter((step): step is GraphSnapshot => step.kind === 'graph');
}
