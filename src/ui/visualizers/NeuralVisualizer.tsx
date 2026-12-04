import { useI18n } from '../i18n';
import { useLayoutEffect, useRef, useState } from 'react';
import type { StepSnapshot } from '../../core/types/snapshot';
import { NeuralRenderer } from '../../renderer/canvas/NeuralRenderer';
import type { TraceJob } from '../../worker/ruleDefinitions';
import { NeuralToolbar } from '../controls/NeuralToolbar';
import type { NeuralControls } from '../controls/NeuralToolbar';

type NeuralSnapshot = Extract<StepSnapshot, { kind: 'neural' }>;

export function NeuralVisualizer({ onTrace, snapshot }: {
  readonly onTrace: (job: TraceJob, delayMs?: number) => void;
  readonly snapshot: NeuralSnapshot | null;
}) {
  const { text } = useI18n();
  const [settings, setSettings] = useState<NeuralControls>({
    dataset: 'xor', hiddenLayers: [4], learningRate: 0.7, epochs: 60,
  });
  const canvas = useRef<HTMLCanvasElement>(null);
  const renderer = useRef<NeuralRenderer | null>(null);

  useLayoutEffect(() => {
    if (!canvas.current) return;
    const instance = new NeuralRenderer(canvas.current);
    renderer.current = instance;
    return () => { renderer.current = null; instance.dispose(); };
  }, []);
  useLayoutEffect(() => {
    onTrace({ algorithmId: 'micro-mlp', inputPayload: settings }, 110);
  }, [onTrace, settings]);
  useLayoutEffect(() => { renderer.current?.update(snapshot, text); }, [snapshot, text]);

  return (
    <section className="panel visualizer" aria-labelledby="neural-title">
      <div className="visualizer-heading">
        <h2 id="neural-title">{text.neural}</h2>
        {snapshot && <span className="status">{text[snapshot.state.phase]}</span>}
      </div>
      <NeuralToolbar value={settings} onChange={setSettings} />
      <div className="canvas-stack neural-canvas">
        <canvas ref={canvas} role="img" aria-label={text.neuralDescription} />
      </div>
      <div className="canvas-legend">
        <span><i className="legend-positive-weight" />{text.positiveWeight}</span>
        <span><i className="legend-negative-weight" />{text.negativeWeight}</span>
        <span>{snapshot?.state.phase === 'backward' ? text.showDelta : text.showActivation}</span>
      </div>
    </section>
  );
}
