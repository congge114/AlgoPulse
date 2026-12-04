export type DPAlgorithmId = 'edit-distance' | 'knapsack-01';

export interface DPCellCoord {
  readonly row: number;
  readonly col: number;
}

export interface DPDependency extends DPCellCoord {
  readonly label: string;
  readonly isChosen: boolean;
}

export interface DPTableState {
  readonly algorithm: DPAlgorithmId;
  readonly rows: number;
  readonly cols: number;
  readonly rowLabels: readonly string[];
  readonly colLabels: readonly string[];
  readonly values: readonly (number | null)[];
  readonly activeCell: DPCellCoord | null;
  readonly dependencies: readonly DPDependency[];
  readonly transitionFormula: string;
  readonly optimalPath: readonly DPCellCoord[];
}
