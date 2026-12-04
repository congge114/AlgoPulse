import { useSyncExternalStore } from 'react';
import type { TimelineController } from '../../core/types/timeline';

export function useTimeline(timeline: TimelineController) {
  const meta = useSyncExternalStore(timeline.subscribe, timeline.getMeta, timeline.getMeta);
  const snapshot = timeline.getSnapshotAt(meta.currentStep);
  return { meta, snapshot };
}
