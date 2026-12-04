export type DatasetId = 'xor' | 'linear' | 'circle';
export interface TrainingSample {
  readonly input: readonly [number, number];
  readonly target: 0 | 1;
}

export const datasets: Readonly<Record<DatasetId, { label: string; samples: readonly TrainingSample[] }>> = {
  xor: {
    label: 'XOR',
    samples: [
      { input: [-1, -1], target: 0 }, { input: [-1, 1], target: 1 },
      { input: [1, -1], target: 1 }, { input: [1, 1], target: 0 },
    ],
  },
  linear: {
    label: 'Linear Separable',
    samples: [
      { input: [-1, -0.75], target: 0 }, { input: [0.2, 0.8], target: 1 },
      { input: [-0.7, 0.35], target: 0 }, { input: [0.85, 0.3], target: 1 },
      { input: [0.35, -0.95], target: 0 }, { input: [0.8, -0.2], target: 1 },
    ],
  },
  circle: {
    label: 'Circle',
    samples: [
      { input: [-0.25, -0.25], target: 1 }, { input: [-1, 0], target: 0 },
      { input: [0.25, -0.25], target: 1 }, { input: [0, -1], target: 0 },
      { input: [-0.25, 0.25], target: 1 }, { input: [1, 0], target: 0 },
      { input: [0.25, 0.25], target: 1 }, { input: [0, 1], target: 0 },
    ],
  },
};

export function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let word = Math.imul(state ^ (state >>> 15), 1 | state);
    word ^= word + Math.imul(word ^ (word >>> 7), 61 | word);
    return ((word ^ (word >>> 14)) >>> 0) / 4294967296;
  };
}
