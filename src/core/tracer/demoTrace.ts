import type { StepSnapshot } from '../types/snapshot';
import { TracerContext } from './TracerContext';

export function createDemoTrace(length = 500): readonly StepSnapshot[] {
  const tracer = new TracerContext(length);
  const cols = 25;
  const rows = Math.ceil(length / cols);
  const rowLabels = Array.from({ length: rows }, (_, index) => index ? 'ACGT'[(index - 1) % 4] ?? '' : '∅');
  const colLabels = Array.from({ length: cols }, (_, index) => index ? 'AGTC'[(index - 1) % 4] ?? '' : '∅');
  const values: (number | null)[] = Array.from({ length: rows * cols }, () => null);

  for (let stepIndex = 0; stepIndex < length; stepIndex++) {
    const row = Math.floor(stepIndex / cols);
    const col = stepIndex % cols;
    const above = row > 0 ? (values[stepIndex - cols] ?? 0) : 0;
    const left = col > 0 ? (values[stepIndex - 1] ?? 0) : 0;
    const diagonal = row > 0 && col > 0 ? (values[stepIndex - cols - 1] ?? 0) : 0;
    const substitutionCost = rowLabels[row] === colLabels[col] ? 0 : 1;
    const value = row === 0 ? col : col === 0 ? row :
      Math.min(above + 1, left + 1, diagonal + substitutionCost);
    values[stepIndex] = value;

    tracer.emit({
      kind: 'dp',
      codeLine: row === 0 || col === 0 ? 3 : 7,
      annotation: `Set table[${row}][${col}] to ${value}.`,
      variables: [
        { name: 'row', value: row, changed: stepIndex === 0 || col === 0 },
        { name: 'column', value: col, changed: true },
        { name: 'above', value: row > 0 ? above : null },
        { name: 'left', value: col > 0 ? left : null },
        { name: 'cellValue', value, changed: true },
      ],
      state: {
        algorithm: 'edit-distance',
        rows,
        cols,
        rowLabels,
        colLabels,
        values,
        activeCell: { row, col },
        dependencies: [],
        transitionFormula: 'min(above + 1, left + 1, diagonal + substitutionCost)',
        optimalPath: [],
      },
    });
  }
  return tracer.snapshots;
}
