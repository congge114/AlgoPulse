import { describe, expect, it } from 'vitest';
import { datasets } from '../core/tracer/neural/datasets';
import { traceMicroMlp } from '../core/tracer/neural/microMlp';
import { StepLimitExceededError } from '../core/tracer/TracerContext';

describe('Micro-MLP', () => {
  it('learns XOR over 200 epochs and keeps every weight and gradient finite', () => {
    const steps = traceMicroMlp({ dataset: 'xor', epochs: 200 });
    const history = steps.at(-1)!.state.lossHistory;
    const epochAverage = (epoch: number) => history.filter((point) => point.epoch === epoch)
      .reduce((sum, point) => sum + point.loss / 4, 0);

    expect(history).toHaveLength(800);
    expect(epochAverage(200)).toBeLessThan(epochAverage(1) * 0.25);
    expect(new Set(steps.map(({ state }) => state.phase))).toEqual(new Set(['forward', 'loss', 'backward', 'update']));
    expect(steps.every((step, index) => step.stepIndex === index && step.state.synapses.every(
      ({ weight, gradient }) => Number.isFinite(weight) && Number.isFinite(gradient),
    ))).toBe(true);
    expect(history.every(({ stepIndex, loss }) =>
      steps[stepIndex]?.state.phase === 'loss' && steps[stepIndex]?.state.currentLoss === loss,
    )).toBe(true);
  });

  it('reproduces the entire trace and applies the recorded gradients to weights and biases', () => {
    const options = { dataset: 'xor', epochs: 3, seed: 42, hiddenLayers: [3, 2] } as const;
    const steps = traceMicroMlp(options);
    expect(traceMicroMlp(options)).toStrictEqual(steps);
    expect(steps[0]?.state.layerSizes).toEqual([2, 3, 2, 1]);
    const firstUpdate = steps.findIndex(({ state }) => state.phase === 'update');
    const before = steps[firstUpdate - 1]!.state;
    const after = steps[firstUpdate]!.state;
    const neurons = new Map(before.neurons.map((neuron) => [neuron.id, neuron]));
    for (const [index, synapse] of before.synapses.entries()) {
      expect(synapse.gradient).toBe(neurons.get(synapse.fromNeuronId)!.activation * neurons.get(synapse.toNeuronId)!.delta);
      expect(after.synapses[index]?.weight).toBe(synapse.weight - after.learningRate * synapse.gradient);
    }
    for (const [index, neuron] of before.neurons.entries()) {
      expect(after.neurons[index]?.bias).toBe(neuron.bias - after.learningRate * neuron.delta);
    }
    expect(steps[firstUpdate]?.auxStructures[0]?.kind).toBe('gradient-table');
  });

  it('provides the three fixed datasets and checks the step budget before training', () => {
    expect(Object.values(datasets).map(({ samples }) => samples.length)).toEqual([4, 6, 8]);
    expect(() => traceMicroMlp({ epochs: 2 }, 10)).toThrow(StepLimitExceededError);
  });
});
