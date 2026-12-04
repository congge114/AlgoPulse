import type { NumericRule } from '../NumericRule';
import type { GraphInput } from './graphInput';
import { traceShortestPath } from './shortestPath';

export function traceDijkstra(input: GraphInput, maxSteps?: number, rule?: NumericRule) {
  return traceShortestPath(input, undefined, maxSteps, rule);
}
