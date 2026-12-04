import { useI18n } from '../../ui/i18n';
import { useMemo } from 'react';
import type { KeyboardEvent, PointerEvent } from 'react';
import type { LossPoint } from '../../core/types/neural';
import type { TimelineController } from '../../core/types/timeline';

const WIDTH = 640;
const HEIGHT = 166;
const LEFT = 55;
const RIGHT = 621;
const TOP = 14;
const BOTTOM = 128;

interface LossCurveProps {
  readonly points: readonly LossPoint[];
  readonly currentStep: number;
  readonly totalSteps: number;
  readonly timeline: TimelineController;
}

function locate(points: readonly LossPoint[], step: number): number {
  let first = 0;
  let last = points.length;
  while (first < last) {
    const middle = (first + last) >>> 1;
    if (points[middle]!.stepIndex < step) first = middle + 1;
    else last = middle;
  }
  return first;
}

export function LossCurveChart({ points, currentStep, totalSteps, timeline }: LossCurveProps) {
  const { text } = useI18n();
  const maxStep = Math.max(1, totalSteps - 1);
  const x = (step: number) => LEFT + (RIGHT - LEFT) * step / maxStep;
  const series = useMemo(() => {
    const maxLoss = points.reduce((max, { loss }) => Math.max(max, loss), 0.01);
    const y = (loss: number) => BOTTOM - (BOTTOM - TOP) * loss / maxLoss;
    const d = points.map(({ stepIndex, loss }, index) =>
      `${index === 0 ? 'M' : 'L'}${(LEFT + (RIGHT - LEFT) * stepIndex / maxStep).toFixed(2)},${y(loss).toFixed(2)}`,
    ).join(' ');
    return { maxLoss, y, d };
  }, [points, maxStep]);

  const after = locate(points, currentStep);
  const at = after < points.length && points[after]!.stepIndex === currentStep ? after : after - 1;
  const selected = points[at];

  function seekPoint(index: number): void {
    const point = points[Math.max(0, Math.min(points.length - 1, index))];
    if (point) timeline.seek(point.stepIndex);
  }

  function clickChart(event: PointerEvent<SVGSVGElement>): void {
    const transform = event.currentTarget.getScreenCTM();
    if (!transform) return;
    const { x: svgX } = new DOMPoint(event.clientX, event.clientY).matrixTransform(transform.inverse());
    const step = (svgX - LEFT) / (RIGHT - LEFT) * maxStep;
    const next = locate(points, step);
    const before = points[next - 1];
    const after = points[next];
    seekPoint(before && (!after || step - before.stepIndex < after.stepIndex - step) ? next - 1 : next);
  }

  function navigate(event: KeyboardEvent<SVGSVGElement>): void {
    const index = event.key === 'ArrowRight' ? at + 1 : event.key === 'ArrowLeft' ? at - 1 :
      event.key === 'Home' ? 0 : event.key === 'End' ? points.length - 1 : null;
    if (index === null) return;
    event.preventDefault();
    seekPoint(index);
  }

  return (
    <section className="panel loss-panel" aria-labelledby="loss-title">
      <div className="visualizer-heading">
        <h2 id="loss-title">{text.trainingLoss}</h2>
        {selected && <span className="muted">{text.lossSummary(selected.epoch, selected.loss.toFixed(4))}</span>}
      </div>
      {points.length === 0 ? <p className="muted">{text.noLoss}</p> : (
        <svg className="loss-chart" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="slider" tabIndex={0}
          aria-label={text.seekLoss} aria-valuemin={1} aria-valuemax={points.length}
          aria-valuenow={Math.max(1, at + 1)} aria-valuetext={selected
            ? text.lossPosition(selected.epoch, selected.stepIndex + 1, selected.loss.toFixed(4)) : text.beforeFirstLoss}
          onPointerDown={clickChart} onKeyDown={navigate}>
          {[0, 0.5, 1].map((part) => (
            <g key={part}>
              <line x1={LEFT} x2={RIGHT} y1={series.y(part * series.maxLoss)} y2={series.y(part * series.maxLoss)} stroke="#39425a" />
              <text x={LEFT - 7} y={series.y(part * series.maxLoss) + 4} textAnchor="end">{(part * series.maxLoss).toFixed(2)}</text>
            </g>
          ))}
          <path d={series.d} fill="none" stroke="#a796fa" strokeWidth="1.7" vectorEffect="non-scaling-stroke" />
          <line x1={x(currentStep)} x2={x(currentStep)} y1={TOP} y2={BOTTOM} stroke="#87e6c1" strokeWidth="1.2" />
          {selected && <circle cx={x(selected.stepIndex)} cy={series.y(selected.loss)} r={3.5} fill="#87e6c1" />}
          <text x={LEFT} y={153}>{text.step(1)}</text>
          <text x={RIGHT} y={153} textAnchor="end">{text.step(totalSteps)}</text>
        </svg>
      )}
    </section>
  );
}
