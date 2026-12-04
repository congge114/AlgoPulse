import type { StepSnapshot } from '../../core/types/snapshot';
import { HiDPICanvas } from './HiDPICanvas';
import { RenderLoop } from './RenderLoop';
import type { Point } from './graphGeometry';

type LayerLabels = { readonly inputLayer: string; readonly outputLayer: string; readonly hiddenLayer: (index: number) => string };

type NeuralSnapshot = Extract<StepSnapshot, { kind: 'neural' }>;
const PHASE_DURATION = 380;

export class NeuralRenderer {
  private readonly layer: HiDPICanvas;
  private readonly frames: RenderLoop;
  private readonly motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  private snapshot: NeuralSnapshot | null = null;
  private layerLabels: LayerLabels | null = null;
  private started = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.frames = new RenderLoop(this.render);
    this.layer = new HiDPICanvas(canvas, () => this.frames.markDirty());
  }

  update(snapshot: NeuralSnapshot | null, labels: LayerLabels): void {
    if (snapshot === this.snapshot && labels === this.layerLabels) return;
    if (snapshot !== this.snapshot) this.started = performance.now();
    this.snapshot = snapshot;
    this.layerLabels = labels;
    this.frames.markDirty();
  }

  dispose(): void {
    this.frames.dispose();
    this.layer.dispose();
  }

  private render = (now: number): boolean => {
    this.layer.clear();
    const step = this.snapshot;
    const labels = this.layerLabels;
    if (!step || !labels) return false;
    const { context, size: { width, height } } = this.layer;
    if (width <= 0 || height <= 0) return false;
    const { state, highlights } = step;
    const { phase, layerSizes } = state;
    const backward = phase === 'backward';
    const moving = (phase === 'forward' || backward) && !this.motion.matches;
    const progress = Math.max(0, Math.min(1, (now - this.started) / PHASE_DURATION));
    const active = new Set(highlights.activeIds);
    const activeLinks = new Set(highlights.activeEdgeIds);
    const radius = 20;
    const xAt = (layer: number) => 36 + layer * (Math.max(1, width - 72) / (layerSizes.length - 1));
    const gap = Math.min(64, (height - 54) / Math.max(...layerSizes));
    const points = new Map<string, Point>(state.neurons.map(({ id, layerIndex, neuronIndex }) => [id, {
      x: xAt(layerIndex),
      y: (height + 18) / 2 + (neuronIndex - (layerSizes[layerIndex]! - 1) / 2) * gap,
    }]));

    for (const link of state.synapses) {
      const from = points.get(link.fromNeuronId)!;
      const to = points.get(link.toNeuronId)!;
      const highlighted = activeLinks.has(link.id);
      context.beginPath();
      context.moveTo(from.x, from.y);
      context.lineTo(to.x, to.y);
      context.strokeStyle = link.weight >= 0
        ? highlighted ? '#77b8ff' : '#39577d'
        : highlighted ? '#ff9b8a' : '#784b50';
      context.lineWidth = Math.min(5, 0.7 + Math.abs(link.weight) * 1.05);
      context.stroke();

      if (moving && highlighted && progress < 1) {
        const t = backward ? 1 - progress : progress;
        const color = backward ? '#ffd895' : '#c8fbef';
        context.save();
        if (backward) {
          context.shadowColor = color;
          context.shadowBlur = 9;
        }
        context.fillStyle = color;
        context.beginPath();
        context.arc(from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t, backward ? 4 : 3.5, 0, Math.PI * 2);
        context.fill();
        context.restore();
      }
    }

    context.font = '600 12px ui-monospace, monospace';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    for (const neuron of state.neurons) {
      const { x, y } = points.get(neuron.id)!;
      const intensity = Math.min(1, Math.abs(neuron.activation));
      context.beginPath();
      context.arc(x, y, radius, 0, 2 * Math.PI);
      context.fillStyle = neuron.activation < 0
        ? `hsl(273 39% ${17 + intensity * 28}%)`
        : `hsl(165 45% ${15 + intensity * 25}%)`;
      context.fill();
      context.strokeStyle = active.has(neuron.id) ? '#e8dcff' : '#62738d';
      context.lineWidth = active.has(neuron.id) ? 2 : 1;
      context.stroke();
      context.fillStyle = '#f3f4fc';
      context.fillText((backward ? neuron.delta : neuron.activation).toFixed(2), x, y, radius * 1.65);
    }
    context.fillStyle = '#aeb9cf';
    for (const index of layerSizes.keys()) {
      const name = index === 0 ? labels.inputLayer : index === layerSizes.length - 1 ? labels.outputLayer : labels.hiddenLayer(index);
      context.fillText(name, xAt(index), 23);
    }
    return moving && progress < 1;
  };
}
