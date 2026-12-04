import { copySnapshotData } from '../timeline/snapshotData';
import type { BaseStepSnapshot, StepSnapshot } from '../types/snapshot';

type TraceInput<T extends StepSnapshot> = T extends BaseStepSnapshot<infer K, infer S>
  ? Pick<BaseStepSnapshot<K, S>, 'kind' | 'state'> &
    Partial<Omit<BaseStepSnapshot<K, S>, 'kind' | 'state' | 'stepIndex'>>
  : never;

export type PartialStep = TraceInput<StepSnapshot>;

export class StepLimitExceededError extends Error {
  constructor(public readonly maxSteps: number) {
    super(`Trace exceeded the limit of ${maxSteps} steps`);
    this.name = 'StepLimitExceededError';
  }
}

export class TracerContext {
  private readonly steps: StepSnapshot[] = [];

  constructor(public readonly maxSteps = 30_000) {
    if (!Number.isSafeInteger(maxSteps) || maxSteps < 0) {
      throw new RangeError('Step limit must be a non-negative safe integer');
    }
  }

  get snapshots(): readonly StepSnapshot[] {
    return this.steps.slice();
  }

  emit(partialStep: PartialStep): StepSnapshot {
    if (this.steps.length >= this.maxSteps) {
      throw new StepLimitExceededError(this.maxSteps);
    }

    const snapshot: StepSnapshot = copySnapshotData({
      ...partialStep,
      stepIndex: this.steps.length,
      codeLine: partialStep.codeLine ?? 0,
      annotation: partialStep.annotation ?? '',
      variables: partialStep.variables ?? [],
      auxStructures: partialStep.auxStructures ?? [],
      highlights: partialStep.highlights ?? {
        activeIds: [],
        visitedIds: [],
        frontierIds: [],
        pathIds: [],
        activeEdgeIds: [],
      },
    });
    this.steps.push(snapshot);
    return snapshot;
  }
}
