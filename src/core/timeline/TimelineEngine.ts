import type { StepSnapshot } from '../types/snapshot';
import type { PlaybackSpeed, TimelineController, TimelineMeta } from '../types/timeline';
import { SnapshotStore } from './SnapshotStore';

interface FrameScheduler {
  request: (callback: FrameRequestCallback) => number;
  cancel: (id: number) => void;
}

const browserFrames: FrameScheduler = {
  request: (callback) => globalThis.requestAnimationFrame(callback),
  cancel: (id) => globalThis.cancelAnimationFrame(id),
};

export class TimelineEngine implements TimelineController {
  private readonly store = new SnapshotStore();
  private readonly listeners = new Set<() => void>();
  private meta: TimelineMeta = Object.freeze({
    status: 'idle',
    currentStep: 0,
    totalSteps: 0,
    speed: 1,
    domain: null,
    keyframeCount: 0,
    diffCount: 0,
  });
  private frameId: number | null = null;
  private previousTime: number | null = null;
  private accumulatedSteps = 0;

  constructor(
    private readonly baseStepsPerSecond = 2,
    private readonly frames: FrameScheduler = browserFrames,
    private readonly maxFrameDeltaSeconds = 0.1,
  ) {
    if (!Number.isFinite(baseStepsPerSecond) || baseStepsPerSecond <= 0) {
      throw new RangeError('Playback rate must be a positive finite number');
    }
    if (!Number.isFinite(maxFrameDeltaSeconds) || maxFrameDeltaSeconds <= 0) {
      throw new RangeError('Maximum frame delta must be a positive finite number');
    }
  }

  loadTrace(snapshots: readonly StepSnapshot[], keyframeInterval?: number): void {
    this.store.load(snapshots, keyframeInterval);
    this.stopFrames();
    this.publish({
      status: 'idle',
      currentStep: 0,
      totalSteps: this.store.length,
      domain: snapshots[0]?.kind ?? null,
      ...this.store.getStats(),
    });
  }

  clear(): void {
    this.stopFrames();
    this.store.clear();
    this.publish({
      status: 'idle',
      currentStep: 0,
      totalSteps: 0,
      domain: null,
      ...this.store.getStats(),
    });
  }

  play(): void {
    const { currentStep, totalSteps, status } = this.meta;
    if (status === 'playing' || totalSteps === 0) return;
    if (totalSteps === 1) {
      this.publish({ status: 'ended' });
      return;
    }
    this.publish({
      status: 'playing',
      currentStep: currentStep === totalSteps - 1 ? 0 : currentStep,
    });
    this.scheduleFrame();
  }

  pause(): void {
    if (this.meta.status !== 'playing') return;
    this.stopFrames();
    this.publish({ status: 'paused' });
  }

  togglePlay(): void {
    if (this.meta.status === 'playing') this.pause();
    else this.play();
  }

  stepForward(): void {
    this.seek(this.meta.currentStep + 1);
  }

  stepBackward(): void {
    this.seek(this.meta.currentStep - 1);
  }

  seek(stepIndex: number): void {
    const { currentStep, status, totalSteps } = this.meta;
    if (totalSteps === 0 || Number.isNaN(stepIndex)) return;
    const nextStep = Math.max(0, Math.min(Math.trunc(stepIndex), totalSteps - 1));
    if (nextStep === totalSteps - 1) {
      this.stopFrames();
      this.publish({ currentStep: nextStep, status: 'ended' });
    } else if (nextStep !== currentStep) {
      this.previousTime = null;
      this.accumulatedSteps = 0;
      this.publish({ currentStep: nextStep, status: status === 'playing' ? status : 'paused' });
    }
  }

  setSpeed(speed: PlaybackSpeed): void {
    if (speed === this.meta.speed) return;
    this.previousTime = null;
    this.publish({ speed });
  }

  getCurrentSnapshot = (): StepSnapshot | null => this.getSnapshotAt(this.meta.currentStep);

  getSnapshotAt(stepIndex: number): StepSnapshot | null {
    return this.store.get(stepIndex);
  }

  getMeta = (): TimelineMeta => this.meta;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  };

  dispose(): void {
    this.listeners.clear();
    this.clear();
  }

  private publish(update: Partial<TimelineMeta>): void {
    const keys = Object.keys(update) as (keyof TimelineMeta)[];
    if (keys.every((key) => this.meta[key] === update[key])) return;
    this.meta = Object.freeze({ ...this.meta, ...update });
    this.listeners.forEach((listener) => listener());
  }

  private scheduleFrame(): void {
    if (this.meta.status === 'playing' && this.frameId === null) {
      this.frameId = this.frames.request(this.onFrame);
    }
  }

  private stopFrames(): void {
    if (this.frameId !== null) this.frames.cancel(this.frameId);
    this.frameId = null;
    this.previousTime = null;
    this.accumulatedSteps = 0;
  }

  private onFrame = (now: number): void => {
    this.frameId = null;
    if (this.meta.status !== 'playing') return;
    const elapsedSeconds = Math.min(
      Math.max(0, (now - (this.previousTime ?? now)) / 1000),
      this.maxFrameDeltaSeconds,
    );
    this.previousTime = now;
    this.accumulatedSteps += elapsedSeconds * this.baseStepsPerSecond * this.meta.speed;
    const wholeSteps = Math.floor(this.accumulatedSteps);

    if (wholeSteps > 0) {
      const finalStep = this.meta.totalSteps - 1;
      const nextStep = Math.min(this.meta.currentStep + wholeSteps, finalStep);
      this.accumulatedSteps -= wholeSteps;
      if (nextStep === finalStep) {
        this.stopFrames();
        this.publish({ status: 'ended', currentStep: nextStep });
      } else {
        this.publish({ currentStep: nextStep });
      }
    }
    this.scheduleFrame();
  };
}
