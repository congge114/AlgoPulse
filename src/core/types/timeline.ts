import type { DomainKind, StepSnapshot } from './snapshot';

export type PlaybackSpeed = 0.25 | 0.5 | 1 | 2 | 4;
export type PlaybackStatus = 'idle' | 'playing' | 'paused' | 'ended';

export interface TimelineMeta {
  readonly status: PlaybackStatus;
  readonly currentStep: number;
  readonly totalSteps: number;
  readonly speed: PlaybackSpeed;
  readonly domain: DomainKind | null;
  readonly keyframeCount: number;
  readonly diffCount: number;
}

export interface TimelineController {
  loadTrace(snapshots: readonly StepSnapshot[], keyframeInterval?: number): void;
  clear(): void;
  play(): void;
  pause(): void;
  togglePlay(): void;
  stepForward(): void;
  stepBackward(): void;
  seek(stepIndex: number): void;
  setSpeed(speed: PlaybackSpeed): void;
  getCurrentSnapshot(): StepSnapshot | null;
  getSnapshotAt(stepIndex: number): StepSnapshot | null;
  getMeta(): TimelineMeta;
  subscribe(listener: () => void): () => void;
  dispose(): void;
}
