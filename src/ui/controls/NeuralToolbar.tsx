import { useI18n } from '../i18n';
import type { DatasetId } from '../../core/tracer/neural/datasets';

export interface NeuralControls {
  readonly dataset: DatasetId;
  readonly hiddenLayers: readonly number[];
  readonly learningRate: number;
  readonly epochs: number;
}

export function NeuralToolbar({ value, onChange }: {
  readonly value: NeuralControls;
  readonly onChange: (value: NeuralControls) => void;
}) {
  const { text } = useI18n();
  const datasetIds: readonly DatasetId[] = ['xor', 'linear', 'circle'];
  return (
    <div className="toolbar-row neural-toolbar">
      <label>{text.dataset}
        <select className="control" value={value.dataset} onChange={(event) => {
          const dataset = event.currentTarget.value;
          if (dataset === 'xor' || dataset === 'linear' || dataset === 'circle') onChange({ ...value, dataset });
        }}>
          {datasetIds.map((id) => <option key={id} value={id}>{text[id]}</option>)}
        </select>
      </label>
      <label>{text.hiddenLayers}
        <select className="control" value={value.hiddenLayers.length} onChange={(event) =>
          onChange({ ...value, hiddenLayers: event.currentTarget.value === '2'
            ? [value.hiddenLayers[0]!, 3] : [value.hiddenLayers[0]!] })}>
          <option value="1">{text.layerCount(1)}</option>
          <option value="2">{text.layerCount(2)}</option>
        </select>
      </label>
      {value.hiddenLayers.map((count, index) => (
        <label key={index}>{text.layerNeurons(index + 1)}
          <select className="control" value={count} onChange={(event) => {
            const size = Number(event.currentTarget.value);
            onChange({ ...value, hiddenLayers: value.hiddenLayers.map((prior, i) => i === index ? size : prior) });
          }}>
            {[2, 3, 4, 5, 6].map((size) => <option key={size}>{size}</option>)}
          </select>
        </label>
      ))}
      <label>{text.learningRate} <output>{value.learningRate.toFixed(2)}</output>
        <input className="control" aria-label={text.learningRate} type="range" min="0.01" max="1" step="0.01"
          value={value.learningRate} onChange={(event) => onChange({ ...value, learningRate: event.currentTarget.valueAsNumber })} />
      </label>
      <label>{text.epochs}
        <select className="control" value={value.epochs} onChange={(event) =>
          onChange({ ...value, epochs: Number(event.currentTarget.value) })}>
          {[10, 25, 60, 100, 150, 200].map((epochs) => <option key={epochs}>{epochs}</option>)}
        </select>
      </label>
    </div>
  );
}
