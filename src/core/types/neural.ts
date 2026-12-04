export type NeuralPhase = 'forward' | 'loss' | 'backward' | 'update';

export interface NeuronSnapshot {
  readonly id: string;
  readonly layerIndex: number;
  readonly neuronIndex: number;
  readonly preActivation: number;
  readonly activation: number;
  readonly bias: number;
  readonly delta: number;
}

export interface SynapseSnapshot {
  readonly id: string;
  readonly fromNeuronId: string;
  readonly toNeuronId: string;
  readonly weight: number;
  readonly gradient: number;
}

export interface LossPoint {
  readonly epoch: number;
  readonly stepIndex: number;
  readonly loss: number;
}

export interface NeuralNetState {
  readonly phase: NeuralPhase;
  readonly layerSizes: readonly number[];
  readonly learningRate: number;
  readonly epoch: number;
  readonly sampleIndex: number;
  readonly inputSample: readonly number[];
  readonly targetOutput: readonly number[];
  readonly currentLoss: number;
  readonly neurons: readonly NeuronSnapshot[];
  readonly synapses: readonly SynapseSnapshot[];
  readonly lossHistory: readonly LossPoint[];
}
