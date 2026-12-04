import type { NumericRule } from '../NumericRule';
import type { DPAlgorithmId, DPCellCoord, DPDependency } from '../../types/dp';
import type { StepSnapshot } from '../../types/snapshot';
import { StepLimitExceededError, TracerContext } from '../TracerContext';

type DPSnapshot = Extract<StepSnapshot, { kind: 'dp' }>;
export interface Candidate extends DPCellCoord {
  readonly label: string;
  readonly value: number;
}

export function traceTable(
  algorithm: DPAlgorithmId, rowLabels: readonly string[], colLabels: readonly string[],
  compute: (row: number, col: number, read: (row: number, col: number) => number) => {
    candidates: readonly Candidate[];
    choose: 'min' | 'max';
    formula: string;
  },
  maxSteps = 30_000, rule?: NumericRule,
): readonly DPSnapshot[] {
  const tracer = new TracerContext(maxSteps);
  const rows = rowLabels.length;
  const cols = colLabels.length;
  if (rows * cols > maxSteps) throw new StepLimitExceededError(maxSteps);
  const values = Array<number | null>(rows * cols).fill(null);
  const predecessors: (DPCellCoord | undefined)[] = [];
  const optimalPath: DPCellCoord[] = [];
  const index = (row: number, col: number) => row * cols + col;
  const read = (row: number, col: number) => {
    const value = values[index(row, col)];
    if (value == null) throw new Error('DP predecessor has not been computed');
    return value;
  };
  const emit = (codeLine: number, activeCell: DPCellCoord | null, dependencies: DPDependency[], formula: string) => {
    tracer.emit({
      kind: 'dp', codeLine: rule ? (codeLine === 3 || codeLine === 6 ? rule.line : 0) : codeLine, annotation: formula,
      state: { algorithm, rows, cols, rowLabels, colLabels, values, activeCell,
        dependencies, transitionFormula: formula, optimalPath },
      variables: activeCell ? [
        { name: 'row', value: activeCell.row },
        { name: 'column', value: activeCell.col },
        { name: 'value', value: read(activeCell.row, activeCell.col), changed: codeLine < 8 },
      ] : [{ name: 'result', value: values[values.length - 1] }],
      auxStructures: [{ kind: 'formula', title: 'Transition', items: [{ id: 'formula', label: '', value: formula }] }],
    });
  };

  values[0] = 0;
  // The origin is a boundary seed and has no predecessor.
  emit(1, null, [], 'Initialize the origin to 0.');
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      if (row === 0 && col === 0) continue;
      const { candidates, choose, formula } = compute(row, col, read);
      const optimal = candidates.reduce((winner, candidate) =>
        (choose === 'min' ? candidate.value < winner.value : candidate.value > winner.value)
          ? candidate : winner,
      );
      const chosenIndex = rule?.evaluate(
        candidates[0]!.value, candidates[1]?.value ?? 0, candidates[2]?.value ?? 0, candidates.length,
      );
      const best = chosenIndex === undefined ? optimal : candidates[chosenIndex];
      if (!best) throw new RangeError('Return the index of an available predecessor');
      const appliedFormula = best === optimal ? formula : `choose transition ${chosenIndex} (${best.label}, ${best.value})`;
      values[index(row, col)] = best.value;
      predecessors[index(row, col)] = { row: best.row, col: best.col };
      emit(row === 0 || col === 0 ? 3 : 6, { row, col }, candidates.map((candidate) => ({
        row: candidate.row, col: candidate.col, label: candidate.label, isChosen: candidate === best,
      })), `[${row}, ${col}] = ${appliedFormula} = ${best.value}`);
    }
  }

  let cell: DPCellCoord | undefined = { row: rows - 1, col: cols - 1 };
  while (cell) {
    optimalPath.unshift(cell);
    const predecessor: DPCellCoord | undefined = predecessors[index(cell.row, cell.col)];
    emit(8, cell, predecessor ? [{ ...predecessor, label: 'Predecessor', isChosen: true }] : [],
      `Backtrack through [${cell.row}, ${cell.col}] = ${read(cell.row, cell.col)}.`);
    cell = predecessor;
  }
  emit(9, null, [], `Optimal value: ${read(rows - 1, cols - 1)}.`);
  return tracer.snapshots.filter((step): step is DPSnapshot => step.kind === 'dp');
}
