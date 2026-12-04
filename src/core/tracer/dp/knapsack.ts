import type { NumericRule } from '../NumericRule';
import { StepLimitExceededError } from '../TracerContext';
import { traceTable } from './tableTrace';
import type { Candidate } from './tableTrace';

export interface KnapsackItem {
  readonly weight: number;
  readonly value: number;
  readonly label?: string;
}

export function traceKnapsack(items: readonly KnapsackItem[], capacity: number, maxSteps = 30_000, rule?: NumericRule) {
  if (!Number.isSafeInteger(capacity) || capacity < 0) {
    throw new RangeError('Knapsack capacity must be a non-negative integer');
  }
  if (items.some(({ weight, value }) => !Number.isSafeInteger(weight) || weight < 0 || !Number.isFinite(value))) {
    throw new RangeError('Item weights must be non-negative integers and values must be finite');
  }
  if (!Number.isSafeInteger(maxSteps) || maxSteps < 0) {
    throw new RangeError('Step limit must be a non-negative safe integer');
  }
  if ((items.length + 1) * (capacity + 1) > maxSteps) throw new StepLimitExceededError(maxSteps);
  const rows = ['∅', ...items.map(({ label }, index) => label ?? `Item ${index + 1}`)];
  const cols = Array.from({ length: capacity + 1 }, (_, index) => String(index));
  return traceTable('knapsack-01', rows, cols, (row, col, read) => {
    if (row === 0) {
      const value = read(0, col - 1);
      return { candidates: [{ row: 0, col: col - 1, label: 'No items', value }], choose: 'max', formula: `${value} + 0` };
    }
    const item = items[row - 1]!;
    const exclude = read(row - 1, col);
    const candidates: Candidate[] = [{ row: row - 1, col, label: 'Skip item', value: exclude }];
    if (item.weight > col) {
      return { candidates, choose: 'max', formula: `${exclude} + 0 (weight ${item.weight} exceeds ${col})` };
    }
    const remaining = col - item.weight;
    const before = read(row - 1, remaining);
    candidates.push({ row: row - 1, col: remaining, label: 'Take item', value: before + item.value });
    return { candidates, choose: 'max', formula: `max(${exclude}, ${before} + ${item.value})` };
  }, maxSteps, rule);
}
