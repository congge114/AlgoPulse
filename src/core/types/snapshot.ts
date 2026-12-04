import type { DPTableState } from './dp';
import type { GraphState } from './graph';
import type { NeuralNetState } from './neural';

export type DomainKind = 'graph' | 'dp' | 'neural';
export type ScalarValue = string | number | boolean | null | undefined;

export interface VariableEntry {
  name: string;
  value: ScalarValue | ScalarValue[] | Record<string, ScalarValue>;
  changed?: boolean;
}

export interface AuxStructureView {
  kind: 'min-heap' | 'queue' | 'stack' | 'map' | 'formula' | 'gradient-table';
  title: string;
  items: ReadonlyArray<{
    id: string;
    label: string;
    value: string | number;
    highlight?: 'active' | 'updated' | 'popped' | 'none';
  }>;
}

export interface HighlightSet {
  activeIds: readonly string[];
  visitedIds: readonly string[];
  frontierIds: readonly string[];
  pathIds: readonly string[];
  activeEdgeIds: readonly string[];
}

export interface BaseStepSnapshot<K extends DomainKind, S> {
  readonly stepIndex: number;
  readonly kind: K;
  readonly codeLine: number;
  readonly annotation: string;
  readonly variables: readonly VariableEntry[];
  readonly auxStructures: readonly AuxStructureView[];
  readonly highlights: HighlightSet;
  readonly state: Readonly<S>;
}

export type StepSnapshot =
  | BaseStepSnapshot<'graph', GraphState>
  | BaseStepSnapshot<'dp', DPTableState>
  | BaseStepSnapshot<'neural', NeuralNetState>;

export interface StatePatchOp {
  readonly path: readonly (string | number)[];
  readonly value: unknown;
}

export interface StepDiff {
  readonly stepIndex: number;
  readonly baseKeyframeIndex: number;
  readonly codeLine: number;
  readonly annotation: string;
  readonly variables: readonly VariableEntry[];
  readonly auxStructures: readonly AuxStructureView[];
  readonly highlights: HighlightSet;
  readonly statePatches: readonly StatePatchOp[];
}
