import type { DomainKind, StepDiff, StepSnapshot } from '../types/snapshot';
import { applyStatePatches, createStatePatches } from './diffEngine';
import { copySnapshotData, freezeSnapshotData } from './snapshotData';

const DEFAULT_KEYFRAME_INTERVAL = 64;
const CACHE_CAPACITY = 128;

type Entry = StepSnapshot | { readonly kind: DomainKind; readonly diff: StepDiff };

export class SnapshotStore {
  private entries: readonly Entry[] = [];
  private keyframeInterval = DEFAULT_KEYFRAME_INTERVAL;
  private readonly cache = new Map<number, StepSnapshot>();

  get length(): number {
    return this.entries.length;
  }

  load(snapshots: readonly StepSnapshot[], keyframeInterval = DEFAULT_KEYFRAME_INTERVAL): void {
    if (!Number.isSafeInteger(keyframeInterval) || keyframeInterval < 1) {
      throw new RangeError('Keyframe interval must be a positive safe integer');
    }

    const entries: Entry[] = [];
    const copies = new WeakMap<object, object>();
    let previous: StepSnapshot | undefined;
    for (const [index, source] of snapshots.entries()) {
      if (source.stepIndex !== index) {
        throw new RangeError(`Expected snapshot at position ${index} to have stepIndex ${index}`);
      }
      const snapshot = copySnapshotData(source, copies);
      const baseKeyframeIndex = index - (index % keyframeInterval);
      if (index === baseKeyframeIndex || previous === undefined) {
        entries.push(snapshot);
      } else {
        const { kind, state, ...metadata } = snapshot;
        entries.push({
          kind,
          diff: {
            ...metadata,
            baseKeyframeIndex,
            statePatches: createStatePatches(previous.state, state),
          },
        });
      }
      previous = snapshot;
    }

    this.entries = entries;
    this.keyframeInterval = keyframeInterval;
    this.cache.clear();
  }

  get(stepIndex: number): StepSnapshot | null {
    if (!Number.isInteger(stepIndex)) return null;
    const target = this.entries[stepIndex];
    if (!target) return null;
    if (!('diff' in target)) return target;

    const { baseKeyframeIndex } = target.diff;
    let startIndex = stepIndex;
    let snapshot: StepSnapshot | undefined;

    // Prefer the closest cached predecessor in this keyframe's block.
    for (; startIndex > baseKeyframeIndex; startIndex--) {
      snapshot = this.cache.get(startIndex);
      if (snapshot) {
        this.remember(snapshot);
        break;
      }
    }

    if (!snapshot) {
      const keyframe = this.entries[baseKeyframeIndex];
      if (!keyframe || 'diff' in keyframe) {
        throw new Error(`Missing keyframe at ${baseKeyframeIndex}`);
      }
      snapshot = keyframe;
    }

    for (let index = startIndex + 1; index <= stepIndex; index++) {
      const entry = this.entries[index];
      if (!entry || !('diff' in entry)) {
        throw new Error(`Missing delta at ${index}`);
      }
      const { baseKeyframeIndex: _base, statePatches, ...metadata } = entry.diff;
      const state = freezeSnapshotData(applyStatePatches(snapshot.state, statePatches));
      // Each delta was generated from the original state for this domain.
      snapshot = Object.freeze({ ...metadata, kind: entry.kind, state }) as StepSnapshot;
      this.remember(snapshot);
    }
    return snapshot;
  }

  getStats(): { keyframeCount: number; diffCount: number } {
    const keyframeCount = Math.ceil(this.length / this.keyframeInterval);
    return { keyframeCount, diffCount: this.length - keyframeCount };
  }

  clear(): void {
    this.entries = [];
    this.cache.clear();
  }

  private remember(snapshot: StepSnapshot): void {
    this.cache.delete(snapshot.stepIndex);
    this.cache.set(snapshot.stepIndex, snapshot);
    if (this.cache.size > CACHE_CAPACITY) {
      const oldestIndex = this.cache.keys().next().value;
      if (oldestIndex !== undefined) this.cache.delete(oldestIndex);
    }
  }
}
