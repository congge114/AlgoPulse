import { describe, expect, it } from 'vitest';
import { traceEditDistance } from '../core/tracer/dp/editDistance';
import { traceKnapsack } from '../core/tracer/dp/knapsack';
import type { StepSnapshot } from '../core/types/snapshot';

function expectCompleteTrace(snapshots: readonly Extract<StepSnapshot, { kind: 'dp' }>[], result: number): void {
  const end = snapshots.at(-1)!;
  const { rows, cols, values, optimalPath } = end.state;
  expect(values.at(-1)).toBe(result);
  expect(optimalPath[0]).toEqual({ row: 0, col: 0 });
  expect(optimalPath.at(-1)).toEqual({ row: rows - 1, col: cols - 1 });
  const computations = snapshots.filter(({ codeLine }) => codeLine === 3 || codeLine === 6);
  expect(computations).toHaveLength(rows * cols - 1);
  expect(new Set(computations.map(({ state }) => JSON.stringify(state.activeCell))).size).toBe(rows * cols - 1);
  for (const step of computations) {
    const { activeCell, dependencies, transitionFormula } = step.state;
    expect(activeCell).not.toBeNull();
    expect(dependencies.length).toBeGreaterThan(0);
    expect(dependencies.filter(({ isChosen }) => isChosen)).toHaveLength(1);
    expect(transitionFormula).toMatch(/\d.+\d/);
    expect(step.auxStructures[0]?.items[0]?.value).toBe(transitionFormula);
    for (const { row, col } of dependencies) {
      expect(step.state.values[row * cols + col]).not.toBeNull();
      expect(row * cols + col).toBeLessThan(activeCell!.row * cols + activeCell!.col);
    }
  }
}

describe('DP tracers', () => {
  it('computes edit distance 3 from kitten to sitting and traces the optimal transitions', () => {
    const trace = traceEditDistance('kitten', 'sitting');
    expectCompleteTrace(trace, 3);
    expect(traceEditDistance('kitten', 'sitting')).toStrictEqual(trace);
  });

  it('handles an empty string and Unicode code points', () => {
    expectCompleteTrace(traceEditDistance('', '🐈a'), 2);
    expectCompleteTrace(traceEditDistance('', ''), 0);
  });

  it('computes an optimal 0–1 knapsack value of 10 at capacity 8', () => {
    const trace = traceKnapsack([
      { weight: 2, value: 3 }, { weight: 3, value: 4 },
      { weight: 4, value: 5 }, { weight: 5, value: 6 },
    ], 8);
    expectCompleteTrace(trace, 10);
  });

  it('includes a zero-weight item at most once when capacity is zero', () => {
    expectCompleteTrace(traceKnapsack([{ weight: 0, value: 5 }, { weight: 1, value: 99 }], 0), 5);
  });
});
