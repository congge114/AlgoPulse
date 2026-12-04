import type { DomainKind, StepSnapshot } from './snapshot';

export interface WorkerRunRequest {
  readonly type: 'RUN_TRACER';
  readonly runId: number;
  readonly domain: DomainKind;
  readonly algorithmId: string;
  readonly userCode?: string;
  readonly inputPayload: unknown;
  readonly maxSteps: number;
}

export type WorkerResponse =
  | {
      readonly type: 'RUN_SUCCESS';
      readonly runId: number;
      readonly snapshots: readonly StepSnapshot[];
      readonly durationMs: number;
    }
  | {
      readonly type: 'RUN_ERROR';
      readonly runId: number;
      readonly errorKind: 'SYNTAX' | 'RUNTIME' | 'STEP_LIMIT' | 'TIMEOUT';
      readonly message: string;
      readonly line?: number;
    };
