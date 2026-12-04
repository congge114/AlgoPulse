export const rules = {
  dijkstra: {
    domain: 'graph', params: ['weight', 'distance'],
    source: `// Initialize the frontier.
// Take the nearest node.
// Visit the selected node.
// Inspect each outgoing edge.
// Return its effective cost.
return weight;
// Continue until the frontier is empty.
// Report the shortest path.
// Report an unreachable target.`,
  },
  astar: {
    domain: 'graph', params: ['estimate', 'dx', 'dy'],
    source: `// Estimate the remaining cost from the start.
// Frontier priority is distance + estimate.
// Visit the lowest-priority node.
// dx and dy are unsigned coordinate differences.
// Return the estimated remaining cost.
return estimate;
// Continue until the goal is selected.
// Report the shortest path.
// Report an unreachable target.`,
  },
  'max-flow': {
    domain: 'graph', params: ['bottleneck', 'totalFlow', 'pathLength'],
    source: `// Initialize edge flows.
// Start residual breadth-first search.
// Dequeue a node.
// Explore available residual arcs.
// Return the amount to send on the found path.
return bottleneck;
// Apply the augmentation to the residual graph.
// Record the updated total.
// Report maximum flow when no path remains.`,
  },
  'edit-distance': {
    domain: 'dp', params: ['first', 'second', 'third', 'count'],
    source: `// Initialize the origin.
// Return a predecessor index (0, 1, or 2).
if (count === 1) return 0;
// Candidates are diagonal, above, and left.
if (second < first && second <= third) return 1;
return third < first ? 2 : 0;

// Follow the chosen predecessors.
// Report the final distance.`,
  },
  'knapsack-01': {
    domain: 'dp', params: ['first', 'second', 'third', 'count'],
    source: `// Initialize the origin.
// Return a predecessor index (0 or 1).
if (count === 1) return 0;
// First skips the item.
// Second takes the item if it fits.
return second > first ? 1 : 0;

// Follow the chosen predecessors.
// Report the final value.`,
  },
  'micro-mlp': {
    domain: 'neural', params: ['baseRate', 'epoch', 'sampleIndex'],
    source: `// Train one sample at a time.
// Forward: compute layer activations.
// Loss: record the squared error.
// Backward: propagate gradients.
// Update: return the learning rate (0.01 to 1).
return baseRate;`,
  },
} as const;

export type RuleId = keyof typeof rules;

export interface TraceJob {
  readonly algorithmId: RuleId;
  readonly inputPayload: unknown;
}
