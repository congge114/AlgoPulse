import type { NumericRule } from '../NumericRule';
import { traceTable } from './tableTrace';

export function traceEditDistance(source: string, target: string, maxSteps?: number, rule?: NumericRule) {
  const from = [...source];
  const to = [...target];
  return traceTable('edit-distance', ['∅', ...from], ['∅', ...to], (row, col, read) => {
    if (row === 0 || col === 0) {
      const prevRow = col === 0 ? row - 1 : row;
      const prevCol = row === 0 ? col - 1 : col;
      const previous = read(prevRow, prevCol);
      return {
        candidates: [{ row: prevRow, col: prevCol, label: row === 0 ? 'Insert' : 'Delete', value: previous + 1 }],
        choose: 'min', formula: `${previous} + 1`,
      };
    }

    const diagonal = read(row - 1, col - 1);
    const above = read(row - 1, col);
    const left = read(row, col - 1);
    const cost = from[row - 1] === to[col - 1] ? 0 : 1;
    return {
      candidates: [
        { row: row - 1, col: col - 1, label: cost === 0 ? 'Match' : 'Replace', value: diagonal + cost },
        { row: row - 1, col, label: 'Delete', value: above + 1 },
        { row, col: col - 1, label: 'Insert', value: left + 1 },
      ],
      choose: 'min', formula: `min(${diagonal} + ${cost}, ${above} + 1, ${left} + 1)`,
    };
  }, maxSteps, rule);
}
