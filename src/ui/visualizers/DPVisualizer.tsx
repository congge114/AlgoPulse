import { useI18n } from '../i18n';
import { localizeTraceText } from '../traceTranslations';
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import type { DPAlgorithmId } from '../../core/types/dp';
import type { StepSnapshot } from '../../core/types/snapshot';
import type { TraceJob } from '../../worker/ruleDefinitions';
import { DP_CELL_HEIGHT, DP_MIN_CELL_WIDTH, DPRenderer } from '../../renderer/canvas/DPRenderer';

interface DPVisualizerProps {
  readonly onTrace: (job: TraceJob) => void;
  readonly snapshot: Extract<StepSnapshot, { kind: 'dp' }> | null;
}

export function DPVisualizer({ onTrace, snapshot }: DPVisualizerProps) {
  const { locale, text } = useI18n();
  const [algorithm, setAlgorithm] = useState<DPAlgorithmId>('edit-distance');
  const [source, setSource] = useState('kitten');
  const [target, setTarget] = useState('sitting');
  const [weights, setWeights] = useState('2, 3, 4, 5');
  const [values, setValues] = useState('3, 4, 5, 6');
  const [capacity, setCapacity] = useState('8');
  const [error, setError] = useState<'commaNumbers' | 'weightValuePairs' | 'capacityRange' | null>(null);
  const background = useRef<HTMLCanvasElement>(null);
  const overlay = useRef<HTMLCanvasElement>(null);
  const renderer = useRef<DPRenderer | null>(null);

  useLayoutEffect(() => {
    if (!background.current || !overlay.current) return;
    const instance = new DPRenderer(background.current, overlay.current);
    renderer.current = instance;
    onTrace({ algorithmId: 'edit-distance', inputPayload: { source: 'kitten', target: 'sitting' } });
    return () => {
      instance.dispose();
      renderer.current = null;
    };
  }, [onTrace]);

  const state = snapshot?.state ?? null;
  const displayState = useMemo(() => state?.algorithm === 'knapsack-01' && locale === 'zh'
    ? { ...state, rowLabels: state.rowLabels.map((label) => localizeTraceText(label, locale)) }
    : state, [state, locale]);
  useLayoutEffect(() => { renderer.current?.update(displayState); }, [displayState]);

  function run(selected: DPAlgorithmId): void {
    if (selected === 'edit-distance') {
      setError(null);
      onTrace({ algorithmId: selected, inputPayload: { source, target } });
      return;
    }
    const split = (input: string) => input.trim() === '' ? [] : input.split(/[,，]/);
    const weightParts = split(weights);
    const valueParts = split(values);
    if ([...weightParts, ...valueParts].some((part) => part.trim() === '')) {
      setError('commaNumbers');
      return;
    }
    if (weightParts.length !== valueParts.length || weightParts.length > 12) {
      setError('weightValuePairs');
      return;
    }
    const limit = capacity.trim() === '' ? NaN : Number(capacity);
    if (!Number.isSafeInteger(limit) || limit < 0 || limit > 28) {
      setError('capacityRange');
      return;
    }
    const items = weightParts.map((weight, index) => ({ weight: Number(weight), value: Number(valueParts[index]) }));
    setError(null);
    onTrace({ algorithmId: selected, inputPayload: { items, capacity: limit } });
  }

  function submit(event: FormEvent): void {
    event.preventDefault();
    run(algorithm);
  }

  return (
    <section className="panel visualizer" aria-labelledby="dp-title">
      <div className="visualizer-heading">
        <h2 id="dp-title">{text.dpMatrix}</h2>
        {state && <span className="muted">{text.matrixSize(state.rows, state.cols)}</span>}
      </div>
      <form className="toolbar-row dp-controls" onSubmit={submit}>
        <label>{text.algorithm}
          <select className="control" value={algorithm} onChange={(event) => {
            const next = event.currentTarget.value === 'knapsack-01' ? 'knapsack-01' : 'edit-distance';
            setAlgorithm(next);
            run(next);
          }}>
            <option value="edit-distance">{text.editDistance}</option>
            <option value="knapsack-01">{text.knapsack}</option>
          </select>
        </label>
        {algorithm === 'edit-distance' ? <>
          <label>{text.source}<input className="control" maxLength={24} value={source} onChange={(event) => setSource(event.currentTarget.value)} /></label>
          <label>{text.target}<input className="control" maxLength={24} value={target} onChange={(event) => setTarget(event.currentTarget.value)} /></label>
        </> : <>
          <label>{text.weights}<input className="control" value={weights} onChange={(event) => setWeights(event.currentTarget.value)} /></label>
          <label>{text.values}<input className="control" value={values} onChange={(event) => setValues(event.currentTarget.value)} /></label>
          <label>{text.capacity}<input className="control edge-weight" type="number" min="0" max="28" required value={capacity}
            onChange={(event) => setCapacity(event.currentTarget.value)} /></label>
        </>}
        <button className="control primary" type="submit">{text.runTrace}</button>
      </form>
      {error && <p className="trace-error" role="alert">{text[error]}</p>}
      <div className="matrix-scroll" tabIndex={0} aria-label={text.scrollableMatrix}>
        <div className="canvas-stack matrix-canvas"
          style={{ minWidth: state ? 77 + state.cols * DP_MIN_CELL_WIDTH : undefined,
            height: state ? 37 + state.rows * DP_CELL_HEIGHT : 240 }}>
          <canvas ref={background} aria-hidden="true" />
          <canvas ref={overlay} aria-label={text.matrixDescription} />
        </div>
      </div>
      <div className="canvas-legend">
        <span><i className="legend-active" />{text.activeCell}</span>
        <span><i className="legend-path" />{text.chosenPath}</span>
        <span><i className="legend-dashed" />{text.otherPredecessors}</span>
      </div>
    </section>
  );
}
