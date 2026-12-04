import { describe, expect, it, vi } from 'vitest';
import { applyStatePatches, createStatePatches } from '../core/timeline/diffEngine';
import { SnapshotStore } from '../core/timeline/SnapshotStore';
import { TimelineEngine } from '../core/timeline/TimelineEngine';
import { createDemoTrace } from '../core/tracer/demoTrace';
import { StepLimitExceededError, TracerContext } from '../core/tracer/TracerContext';

describe('SnapshotStore', () => {
  it('reconstructs all 1,000 steps forward, backward, and in shuffled order', () => {
    const snapshots = createDemoTrace(1000);
    const store = new SnapshotStore();
    store.load(snapshots);
    expect(store.getStats()).toEqual({ keyframeCount: 16, diffCount: 984 });

    const expectOriginal = (index: number) => {
      expect(store.get(index)).toStrictEqual(snapshots[index]);
    };
    for (let index = 0; index < snapshots.length; index++) expectOriginal(index);
    for (let index = snapshots.length - 1; index >= 0; index--) expectOriginal(index);

    const timeline = new TimelineEngine();
    timeline.loadTrace(snapshots);
    const shuffled = Array.from(snapshots.keys());
    let seed = 32;
    for (let index = shuffled.length - 1; index > 0; index--) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const other = seed % (index + 1);
      const item = shuffled[index]!;
      shuffled[index] = shuffled[other]!;
      shuffled[other] = item;
    }

    for (const index of [63, 64, 65, 127, 128, 129, ...shuffled]) {
      timeline.seek(index);
      expect(timeline.getCurrentSnapshot()).toStrictEqual(snapshots[index]);
    }
  });

  it('refreshes least-recently-used entries on access and invalidates them on load', () => {
    const snapshots = createDemoTrace(140);
    const store = new SnapshotStore();
    store.load(snapshots, 140);
    const firstDelta = store.get(1);
    const secondDelta = store.get(2);
    expect(firstDelta).not.toBeNull();
    store.get(128);
    expect(store.get(1)).toBe(firstDelta);
    store.get(129);
    expect(store.get(1)).toBe(firstDelta);
    expect(store.get(2)).not.toBe(secondDelta);
    expect(store.get(2)).toStrictEqual(secondDelta);

    expect(() => store.load(snapshots, 0)).toThrow(RangeError);
    expect(store.length).toBe(140);
    store.load(snapshots, 1);
    expect(store.get(1)).not.toBe(firstDelta);
    expect(store.getStats()).toEqual({ keyframeCount: 140, diffCount: 0 });
    store.clear();
    expect(store.length).toBe(0);
    expect(store.get(1)).toBeNull();
  });
});

describe('state patches', () => {
  it('writes only changed paths, retains shared branches, and leaves inputs intact', () => {
    const shared = Object.freeze({ flag: true });
    const base = Object.freeze({ shared, values: Object.freeze([0, 1, 2]) });
    const next = { shared: { flag: true }, values: [0, 8, 2, 5] };
    const patches = createStatePatches(base, next);
    expect(patches).toStrictEqual([
      { path: ['values', 1], value: 8 },
      { path: ['values', 3], value: 5 },
    ]);
    const result = applyStatePatches(base, patches);
    expect(result).toStrictEqual(next);
    expect(result.shared).toBe(shared);
    expect(base.values).toStrictEqual([0, 1, 2]);
  });

  it('preserves undefined, deletions, signed zero, and sparse array slots', () => {
    const base = { nested: { kept: 1, removed: true }, values: [1, 2, 3], scalar: 0 };
    const values = new Array<number | undefined>(2);
    values[1] = undefined;
    const next = { nested: { kept: undefined }, values, scalar: -0 };
    const result = applyStatePatches(base, createStatePatches(base, next));
    expect(result).toStrictEqual(next);
    expect(Object.hasOwn(result.values, 0)).toBe(false);
    expect(Object.is(result.scalar, -0)).toBe(true);
    expect(applyStatePatches([1, 2, 3], createStatePatches([1, 2, 3], [1]))).toStrictEqual([1]);
  });
});

function manualFrames() {
  let id = 0;
  const pending = new Map<number, FrameRequestCallback>();
  return {
    request: (callback: FrameRequestCallback) => {
      pending.set(++id, callback);
      return id;
    },
    cancel: (frameId: number) => { pending.delete(frameId); },
    advance(now: number) {
      const callbacks = [...pending.values()];
      pending.clear();
      callbacks.forEach((callback) => callback(now));
    },
    get pendingCount() { return pending.size; },
  };
}

describe('TimelineEngine', () => {
  it('transitions from idle through playing and paused to ended, and clamps both boundaries', () => {
    const frames = manualFrames();
    const timeline = new TimelineEngine(2, frames);
    const listener = vi.fn();
    const unsubscribe = timeline.subscribe(listener);
    timeline.loadTrace(createDemoTrace(5));

    const idle = timeline.getMeta();
    expect(idle).toMatchObject({ status: 'idle', currentStep: 0, totalSteps: 5, domain: 'dp' });
    timeline.stepBackward();
    expect(timeline.getMeta()).toBe(idle);

    timeline.play();
    expect(timeline.getMeta().status).toBe('playing');
    frames.advance(0);
    for (let now = 62.5; now < 500; now += 62.5) frames.advance(now);
    expect(timeline.getMeta().currentStep).toBe(0);
    frames.advance(500);
    expect(timeline.getMeta().currentStep).toBe(1);

    timeline.pause();
    expect(timeline.getMeta().status).toBe('paused');
    frames.advance(5000);
    expect(timeline.getMeta().currentStep).toBe(1);
    timeline.setSpeed(4);
    timeline.togglePlay();
    frames.advance(5000);
    for (let now = 5062.5; now <= 5375; now += 62.5) frames.advance(now);
    const ended = timeline.getMeta();
    expect(ended).toMatchObject({ status: 'ended', currentStep: 4, speed: 4 });
    expect(frames.pendingCount).toBe(0);
    timeline.stepForward();
    timeline.seek(10_000);
    expect(timeline.getMeta()).toBe(ended);

    timeline.play();
    expect(timeline.getMeta()).toMatchObject({ status: 'playing', currentStep: 0 });
    timeline.seek(-50);
    expect(timeline.getMeta().currentStep).toBe(0);
    unsubscribe();
    const notifications = listener.mock.calls.length;
    timeline.dispose();
    expect(listener).toHaveBeenCalledTimes(notifications);
    expect(frames.pendingCount).toBe(0);
    expect(timeline.getCurrentSnapshot()).toBeNull();
  });

  it('clamps a tab-switch gap and ignores backward elapsed time', () => {
    const frames = manualFrames();
    const timeline = new TimelineEngine(2, frames);
    timeline.loadTrace(createDemoTrace(5));
    timeline.play();

    frames.advance(0);
    frames.advance(10_000);
    expect(timeline.getMeta()).toMatchObject({ status: 'playing', currentStep: 0 });

    frames.advance(9000);
    for (let now = 9100; now <= 9300; now += 100) frames.advance(now);
    frames.advance(9399);
    expect(timeline.getMeta()).toMatchObject({ status: 'playing', currentStep: 0 });

    // The gap contributed 100 ms and the backward tick contributed zero.
    frames.advance(9400);
    expect(timeline.getMeta()).toMatchObject({ status: 'playing', currentStep: 1 });
  });

  it('uses the configured maximum frame delta', () => {
    const frames = manualFrames();
    const timeline = new TimelineEngine(2, frames, 0.25);
    timeline.loadTrace(createDemoTrace(5));
    timeline.play();

    frames.advance(0);
    frames.advance(5000);
    expect(timeline.getMeta().currentStep).toBe(0);
    frames.advance(10_000);
    expect(timeline.getMeta().currentStep).toBe(1);
  });

  it.each([0, -1, NaN, Infinity, -Infinity])('rejects an invalid maximum frame delta of %s', (limit) => {
    expect(() => new TimelineEngine(2, manualFrames(), limit)).toThrow(RangeError);
  });

  it.each([0.25, 0.5, 1, 2, 4] as const)('honors %sx at the configured base rate', (speed) => {
    const frames = manualFrames();
    const timeline = new TimelineEngine(4, frames);
    timeline.loadTrace(createDemoTrace(5));
    timeline.setSpeed(speed);
    timeline.play();
    frames.advance(0);
    const frameInterval = 1000 / (4 * speed * 16);
    for (let frame = 1; frame <= 16; frame++) frames.advance(frame * frameInterval);
    expect(timeline.getMeta().currentStep).toBe(1);
  });
});

describe('TracerContext', () => {
  it('captures immutable snapshots and rejects the first step beyond the limit', () => {
    const tracer = new TracerContext(1);
    const source = createDemoTrace(1)[0]!;
    const variables = [{ name: 'count', value: 1 }];
    const snapshot = tracer.emit({ ...source, variables });
    variables[0]!.value = 2;
    expect(snapshot.stepIndex).toBe(0);
    expect(snapshot.variables).toStrictEqual([{ name: 'count', value: 1 }]);
    expect(() => tracer.emit(source)).toThrow(StepLimitExceededError);
    expect(tracer.snapshots).toStrictEqual([snapshot]);
  });
});
