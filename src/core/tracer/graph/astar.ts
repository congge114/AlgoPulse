import type { NumericRule } from '../NumericRule';
import type { HeuristicType } from '../../types/graph';
import type { GraphInput } from './graphInput';
import { traceShortestPath } from './shortestPath';

export function traceAStar(input: GraphInput, heuristic: HeuristicType = 'manhattan', maxSteps?: number, rule?: NumericRule) {
  return traceShortestPath(input, heuristic, maxSteps, rule);
}
