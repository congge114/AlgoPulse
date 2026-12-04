import { useI18n } from '../i18n';
import type { PlaybackSpeed, TimelineController, TimelineMeta } from '../../core/types/timeline';

const speeds: readonly PlaybackSpeed[] = [0.25, 0.5, 1, 2, 4];

interface TimelineBarProps {
  readonly timeline: TimelineController;
  readonly meta: TimelineMeta;
}

export function TimelineBar({ timeline, meta }: TimelineBarProps) {
  const { text } = useI18n();
  const { currentStep, totalSteps, status, speed, keyframeCount, diffCount } = meta;
  const isPlaying = status === 'playing';
  const progress = totalSteps > 1 ? currentStep / (totalSteps - 1) * 100 : 0;

  const frames = text.keyframes(keyframeCount);
  const deltas = text.deltas(diffCount);

  return (
    <section className="panel timeline" aria-labelledby="timeline-title">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="timeline-title">{text.timeline}</h2>
        <span className="memory-badge" aria-label={text.snapshotStorage(frames, deltas)}>
          {frames} <span aria-hidden="true">·</span> {deltas}
        </span>
      </div>
      <div className="scrubber">
        <label htmlFor="timeline-step" className="sr-only">{text.timelineStep}</label>
        <input
          id="timeline-step"
          type="range"
          min={0}
          max={Math.max(0, totalSteps - 1)}
          value={currentStep}
          disabled={totalSteps < 2}
          aria-valuetext={totalSteps > 0 ? text.stepOf(currentStep + 1, totalSteps) : text.noSteps}
          style={{ background: `linear-gradient(to right, var(--accent) ${progress}%, var(--track) ${progress}%)` }}
          onChange={(event) => timeline.seek(event.currentTarget.valueAsNumber)}
        />
        <div className="flex justify-between scale" aria-hidden="true">
          <span>{totalSteps > 0 ? '1' : '0'}</span>
          <span>{totalSteps}</span>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <button className="control" aria-label={text.previousStep} onClick={() => timeline.stepBackward()} disabled={currentStep === 0}>
            <span aria-hidden="true">‹</span>
          </button>
          <button className="control primary" onClick={() => timeline.togglePlay()} disabled={totalSteps === 0}>
            {isPlaying ? text.pause : status === 'ended' ? text.replay : text.play}
          </button>
          <button className="control" aria-label={text.nextStep} onClick={() => timeline.stepForward()} disabled={currentStep >= totalSteps - 1}>
            <span aria-hidden="true">›</span>
          </button>
        </div>
        <div className="flex items-center gap-3">
          <label htmlFor="playback-speed" className="muted">{text.speed}</label>
          <select id="playback-speed" className="control speed" value={speed} onChange={(event) => {
            const selected = speeds.find((value) => String(value) === event.currentTarget.value);
            if (selected !== undefined) timeline.setSpeed(selected);
          }}>
            {speeds.map((value) => <option key={value} value={value}>{value}×</option>)}
          </select>
        </div>
      </div>
    </section>
  );
}
