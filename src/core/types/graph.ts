export type GraphAlgorithmId = 'dijkstra' | 'astar' | 'max-flow';
export type HeuristicType = 'manhattan' | 'euclidean';

export interface GraphNode {
  readonly id: string;
  readonly label: string;
  readonly x: number;
  readonly y: number;
  readonly isObstacle?: boolean;
  readonly gridPos?: { readonly row: number; readonly col: number };
}

export interface GraphEdge {
  readonly id: string;
  readonly source: string;
  readonly target: string;
  readonly weight: number;
  readonly directed: boolean;
  readonly capacity?: number;
  readonly flow?: number;
}

export interface GraphState {
  readonly algorithm: GraphAlgorithmId;
  readonly mode: 'graph' | 'grid';
  readonly gridSize?: { readonly rows: number; readonly cols: number };
  readonly heuristic?: HeuristicType;
  readonly startNodeId: string;
  readonly targetNodeId: string;
  readonly nodes: readonly GraphNode[];
  readonly edges: readonly GraphEdge[];
  readonly distances: Readonly<Record<string, number | null>>;
  readonly fScores?: Readonly<Record<string, number | null>>;
  readonly parents: Readonly<Record<string, string | null>>;
  readonly totalFlow?: number;
  readonly bottleneckFlow?: number;
}
