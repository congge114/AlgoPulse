import type { NumericRule } from '../NumericRule';
import type { LossPoint, NeuralPhase, NeuronSnapshot, SynapseSnapshot } from '../../types/neural';
import type { AuxStructureView, StepSnapshot } from '../../types/snapshot';
import { StepLimitExceededError } from '../TracerContext';
import { datasets, mulberry32 } from './datasets';
import type { DatasetId } from './datasets';

export interface MicroMlpOptions {
  readonly dataset?: DatasetId;
  readonly hiddenLayers?: readonly number[];
  readonly learningRate?: number;
  readonly epochs?: number;
  readonly seed?: number;
}

type NeuralSnapshot = Extract<StepSnapshot, { kind: 'neural' }>;

interface Neuron {
  readonly id: string;
  readonly layerIndex: number;
  readonly neuronIndex: number;
  preActivation: number;
  activation: number;
  bias: number;
  delta: number;
}

interface Synapse {
  readonly id: string;
  readonly from: Neuron;
  readonly to: Neuron;
  weight: number;
  gradient: number;
}

export function traceMicroMlp(
  options: MicroMlpOptions = {}, maxSteps = 30_000, schedule?: NumericRule,
): readonly NeuralSnapshot[] {
  const { dataset = 'xor', hiddenLayers = [4], learningRate = 0.7, epochs = 60, seed = 42 } = options;
  if (!Object.hasOwn(datasets, dataset)) throw new RangeError('Unknown neural dataset');
  if (hiddenLayers.length < 1 || hiddenLayers.length > 2 ||
    hiddenLayers.some((size) => !Number.isInteger(size) || size < 2 || size > 6)) {
    throw new RangeError('Use one or two hidden layers with 2–6 neurons each');
  }
  if (!Number.isFinite(learningRate) || learningRate < 0.01 || learningRate > 1) {
    throw new RangeError('Learning rate must be between 0.01 and 1');
  }
  if (!Number.isSafeInteger(epochs) || epochs < 1 || !Number.isSafeInteger(seed)) {
    throw new RangeError('Epochs must be a positive integer and seed must be an integer');
  }
  if (!Number.isSafeInteger(maxSteps) || maxSteps < 0) throw new RangeError('Invalid step limit');

  const { samples } = datasets[dataset];
  const layerSizes = Object.freeze([2, ...hiddenLayers, 1]);
  const stepsPerSample = 2 * (layerSizes.length - 1) + 2;
  if (epochs * samples.length * stepsPerSample > maxSteps) throw new StepLimitExceededError(maxSteps);

  const random = mulberry32(seed);
  const layers: Neuron[][] = layerSizes.map((size, layerIndex) =>
    Array.from({ length: size }, (_, neuronIndex) => ({
      id: `L${layerIndex}N${neuronIndex}`, layerIndex, neuronIndex,
      preActivation: 0, activation: 0, bias: layerIndex === 0 ? 0 : (random() - 0.5) * 0.2, delta: 0,
    })),
  );
  const links: Synapse[][] = layers.slice(1).map((layer, index) => {
    const previous = layers[index]!;
    const bound = Math.sqrt(6 / (previous.length + layer.length));
    return previous.flatMap((from) => layer.map((to) => ({
      id: `${from.id}→${to.id}`, from, to, weight: (2 * random() - 1) * bound, gradient: 0,
    })));
  });
  const allLinks = links.flat();
  const neurons = layers.flat();
  const snapshots: NeuralSnapshot[] = [];
  let neuronViews: readonly NeuronSnapshot[] = [];
  let synapseViews: readonly SynapseSnapshot[] = [];
  let lossHistory: readonly LossPoint[] = Object.freeze([]);
  const none = Object.freeze([] as string[]);
  const emptyAux = Object.freeze([] as AuxStructureView[]);

  for (let epoch = 1; epoch <= epochs; epoch++) {
    for (const [sampleIndex, sample] of samples.entries()) {
      const input = Object.freeze([...sample.input]);
      const target = Object.freeze([sample.target]);
      let loss = 0;
      let rate = learningRate;
      for (const neuron of neurons) {
        neuron.preActivation = 0;
        neuron.activation = 0;
        neuron.delta = 0;
      }
      for (const link of allLinks) link.gradient = 0;
      layers[0]!.forEach((neuron, index) => {
        neuron.activation = input[index]!;
        neuron.preActivation = neuron.activation;
      });

      function emit(
        phase: NeuralPhase, codeLine: number, annotation: string, active: readonly Neuron[],
        activeLinks: readonly Synapse[], updates?: ReadonlyMap<string, number>,
      ): void {
        const gradientTable = activeLinks.filter(({ gradient }) => gradient !== 0)
          .sort((a, b) => Math.abs(b.gradient) - Math.abs(a.gradient)).slice(0, 6);
        const auxStructures: readonly AuxStructureView[] = phase === 'backward' || phase === 'update'
          ? Object.freeze([Object.freeze({
            kind: 'gradient-table' as const, title: phase === 'update' ? 'Weight updates' : 'Top weight gradients',
            items: Object.freeze(gradientTable.map((link) => Object.freeze({
              id: link.id, label: link.id,
              value: updates ? `${updates.get(link.id)!.toFixed(4)} → ${link.weight.toFixed(4)}`
                : link.gradient.toExponential(3),
              highlight: 'updated' as const,
            }))),
          })]) : emptyAux;
        neuronViews = Object.freeze(neurons.map((neuron, index) => {
          const view = neuronViews[index];
          return view && view.activation === neuron.activation && view.preActivation === neuron.preActivation &&
            view.delta === neuron.delta && view.bias === neuron.bias ? view : Object.freeze({ ...neuron });
        }));
        synapseViews = Object.freeze(allLinks.map(({ id, from, to, weight, gradient }, index) => {
          const view = synapseViews[index];
          return view && view.weight === weight && view.gradient === gradient ? view :
            Object.freeze({ id, fromNeuronId: from.id, toNeuronId: to.id, weight, gradient });
        }));
        snapshots.push(Object.freeze({
          stepIndex: snapshots.length, kind: 'neural',
          codeLine: schedule ? (phase === 'update' ? schedule.line : 0) : codeLine, annotation, auxStructures,
          variables: Object.freeze([
            Object.freeze({ name: 'epoch', value: epoch }),
            Object.freeze({ name: 'sample', value: sampleIndex + 1 }),
            Object.freeze({ name: 'learningRate', value: rate }),
            Object.freeze({ name: 'sampleLoss', value: loss, changed: phase === 'loss' }),
          ]),
          highlights: Object.freeze({
            activeIds: Object.freeze(active.map(({ id }) => id)),
            activeEdgeIds: Object.freeze(activeLinks.map(({ id }) => id)),
            visitedIds: none, frontierIds: none, pathIds: none,
          }),
          state: Object.freeze({
            phase, layerSizes, learningRate: rate, epoch, sampleIndex, inputSample: input,
            targetOutput: target, currentLoss: loss, lossHistory,
            neurons: neuronViews, synapses: synapseViews,
          }),
        }));
      }

      for (const [index, layerLinks] of links.entries()) {
        const layer = layers[index + 1]!;
        for (const neuron of layer) neuron.preActivation = neuron.bias;
        for (const { from, to, weight } of layerLinks) to.preActivation += from.activation * weight;
        for (const neuron of layer) {
          neuron.activation = index === links.length - 1
            ? 1 / (1 + Math.exp(-neuron.preActivation)) : Math.tanh(neuron.preActivation);
        }
        emit('forward', 2, `Compute activations in layer ${index + 1}.`, layer, layerLinks);
      }

      const output = layers.at(-1)![0]!;
      const error = output.activation - sample.target;
      loss = error * error;
      lossHistory = Object.freeze([...lossHistory, Object.freeze({ epoch, stepIndex: snapshots.length, loss })]);
      emit('loss', 3, `MSE = (${output.activation.toFixed(4)} − ${sample.target})².`, [output], []);

      for (let index = links.length - 1; index >= 0; index--) {
        const layer = layers[index + 1]!;
        if (index === links.length - 1) {
          output.delta = 2 * error * output.activation * (1 - output.activation);
        } else {
          const outgoing = links[index + 1]!;
          for (const neuron of layer) {
            const propagated = outgoing.reduce((sum, { from, to, weight }) =>
              from === neuron ? sum + to.delta * weight : sum, 0);
            neuron.delta = propagated * (1 - neuron.activation * neuron.activation);
          }
        }
        const incoming = links[index]!;
        for (const link of incoming) link.gradient = link.from.activation * link.to.delta;
        emit('backward', 4, `Backpropagate deltas and gradients through layer ${index + 1}.`, layer, incoming);
      }

      rate = schedule?.evaluate(learningRate, epoch, sampleIndex) ?? learningRate;
      if (!(rate >= 0.01 && rate <= 1)) throw new RangeError('Scheduled learning rate must be between 0.01 and 1');
      if (!Number.isFinite(rate) || rate < 0.01 || rate > 1) {
        throw new RangeError('The learning rate schedule must return a number from 0.01 to 1');
      }
      const before = new Map(allLinks.map(({ id, weight }) => [id, weight]));
      for (const link of allLinks) link.weight -= rate * link.gradient;
      for (const layer of layers.slice(1)) for (const neuron of layer) neuron.bias -= rate * neuron.delta;
      emit('update', 6, 'Apply SGD to weights and biases.', neurons.slice(layerSizes[0]!), allLinks, before);
    }
  }
  return snapshots;
}
