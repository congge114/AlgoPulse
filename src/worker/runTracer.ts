import { traceEditDistance } from '../core/tracer/dp/editDistance';
import { traceKnapsack } from '../core/tracer/dp/knapsack';
import type { KnapsackItem } from '../core/tracer/dp/knapsack';
import { traceAStar } from '../core/tracer/graph/astar';
import { traceDijkstra } from '../core/tracer/graph/dijkstra';
import type { GraphInput } from '../core/tracer/graph/graphInput';
import { traceMaxFlow } from '../core/tracer/graph/maxFlow';
import { traceMicroMlp } from '../core/tracer/neural/microMlp';
import type { MicroMlpOptions } from '../core/tracer/neural/microMlp';
import type { NumericRule } from '../core/tracer/NumericRule';
import { StepLimitExceededError } from '../core/tracer/TracerContext';
import type { WorkerResponse, WorkerRunRequest } from '../core/types/worker';
import { rules } from './ruleDefinitions';
import type { RuleId } from './ruleDefinitions';
import { compileRule, SandboxSyntaxError } from './sandboxGuard';

function isRecord(input: unknown): input is Record<string, unknown> {
  return typeof input === 'object' && input !== null && !Array.isArray(input);
}

export function runTracer(request: WorkerRunRequest): WorkerResponse {
  const started = performance.now();
  let rule: NumericRule | undefined;
  try {
    const { algorithmId, domain, inputPayload, maxSteps, userCode } = request;
    if (!Object.hasOwn(rules, algorithmId)) throw new RangeError('Unknown algorithm');
    const algorithm = algorithmId as RuleId;
    const definition = rules[algorithm];
    if (definition.domain !== domain) throw new RangeError('Algorithm does not match the requested domain');
    if (!Number.isSafeInteger(maxSteps) || maxSteps < 0) {
      throw new RangeError('Step budget must be a non-negative safe integer');
    }
    if (!isRecord(inputPayload)) throw new RangeError('Expected an input object');
    if (userCode !== undefined) rule = compileRule(userCode, definition.params, maxSteps);

    const snapshots = (() => {
      switch (algorithm) {
        case 'dijkstra':
        case 'astar':
        case 'max-flow': {
          const { graph, heuristic } = inputPayload;
          if (!isRecord(graph) || !Array.isArray(graph.nodes) || !Array.isArray(graph.edges) ||
            (graph.mode !== 'graph' && graph.mode !== 'grid') ||
            typeof graph.startNodeId !== 'string' || typeof graph.targetNodeId !== 'string') {
            throw new RangeError('Expected a graph with nodes, edges, and endpoints');
          }
          const input = graph as unknown as GraphInput;
          if (algorithm === 'dijkstra') return traceDijkstra(input, maxSteps, rule);
          if (algorithm === 'max-flow') return traceMaxFlow(input, maxSteps, rule);
          if (heuristic !== undefined && heuristic !== 'manhattan' && heuristic !== 'euclidean') {
            throw new RangeError('Unknown A* heuristic');
          }
          return traceAStar(input, heuristic, maxSteps, rule);
        }
        case 'edit-distance': {
          const { source, target } = inputPayload;
          if (typeof source !== 'string' || typeof target !== 'string') throw new RangeError('Expected two strings');
          return traceEditDistance(source, target, maxSteps, rule);
        }
        case 'knapsack-01': {
          const { items, capacity } = inputPayload;
          if (!Array.isArray(items) || !items.every((item: unknown) => isRecord(item) &&
            typeof item.weight === 'number' && typeof item.value === 'number' &&
            (item.label === undefined || typeof item.label === 'string')) || typeof capacity !== 'number') {
            throw new RangeError('Expected numeric weights, values, and capacity');
          }
          return traceKnapsack(items as KnapsackItem[], capacity, maxSteps, rule);
        }
        case 'micro-mlp': {
          const { dataset, hiddenLayers, learningRate, epochs, seed } = inputPayload;
          if ((dataset !== undefined && typeof dataset !== 'string') ||
            (hiddenLayers !== undefined && !Array.isArray(hiddenLayers)) ||
            [learningRate, epochs, seed].some((value) => value !== undefined && typeof value !== 'number')) {
            throw new RangeError('Invalid neural training options');
          }
          return traceMicroMlp(inputPayload as MicroMlpOptions, maxSteps, rule);
        }
      }
    })();
    return { type: 'RUN_SUCCESS', runId: request.runId, snapshots, durationMs: performance.now() - started };
  } catch (failure: unknown) {
    const line = failure instanceof SandboxSyntaxError ? failure.line : rule?.line;
    return {
      type: 'RUN_ERROR', runId: request.runId,
      errorKind: failure instanceof SandboxSyntaxError ? 'SYNTAX'
        : failure instanceof StepLimitExceededError ? 'STEP_LIMIT' : 'RUNTIME',
      message: failure instanceof Error ? failure.message : String(failure),
      ...(line ? { line } : {}),
    };
  }
}
