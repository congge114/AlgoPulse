import { useI18n } from '../i18n';
import { useLayoutEffect, useRef, useState } from 'react';
import type { GraphInput } from '../../core/tracer/graph/graphInput';
import type { GraphAlgorithmId, GraphState, HeuristicType } from '../../core/types/graph';
import type { StepSnapshot } from '../../core/types/snapshot';
import type { TraceJob } from '../../worker/ruleDefinitions';
import { GraphRenderer } from '../../renderer/canvas/GraphRenderer';
import type { GraphTool } from '../../renderer/canvas/GraphRenderer';
import { GraphToolbar } from '../controls/GraphToolbar';
import { flowPreset, obstaclePreset, weightedPreset } from './graphPresets';

interface GraphVisualizerProps {
  readonly onTrace: (job: TraceJob) => void;
  readonly snapshot: Extract<StepSnapshot, { kind: 'graph' }> | null;
}

export function GraphVisualizer({ onTrace, snapshot }: GraphVisualizerProps) {
  const { text } = useI18n();
  const [graph, setGraph] = useState(weightedPreset);
  const [grid, setGrid] = useState(obstaclePreset);
  const [mode, setMode] = useState<GraphState['mode']>('graph');
  const [algorithm, setAlgorithm] = useState<GraphAlgorithmId>('dijkstra');
  const [heuristic, setHeuristic] = useState<HeuristicType>('manhattan');
  const [tool, setTool] = useState<GraphTool>('move');
  const [directed, setDirected] = useState(false);
  const [weight, setWeight] = useState(1);
  const background = useRef<HTMLCanvasElement>(null);
  const overlay = useRef<HTMLCanvasElement>(null);
  const renderer = useRef<GraphRenderer | null>(null);
  const input = mode === 'graph' ? graph : grid;

  useLayoutEffect(() => {
    if (!background.current || !overlay.current) return;
    const instance = new GraphRenderer(background.current, overlay.current, (next: GraphInput) => {
      if (next.mode === 'grid') setGrid(next);
      else setGraph(next);
    });
    renderer.current = instance;
    return () => {
      instance.dispose();
      renderer.current = null;
    };
  }, []);

  useLayoutEffect(() => {
    onTrace({ algorithmId: algorithm, inputPayload: { graph: input, heuristic } });
  }, [algorithm, heuristic, input, onTrace]);

  useLayoutEffect(() => {
    renderer.current?.update({ input, snapshot, tool, directed, weight });
  }, [input, snapshot, tool, directed, weight]);

  function changeMode(next: GraphState['mode']): void {
    if (mode === next) return;
    setMode(next);
    setTool(next === 'grid' ? 'paint' : 'move');
  }

  function loadPreset(preset: 'weighted' | 'flow' | 'obstacles'): void {
    if (preset === 'obstacles') {
      setGrid(obstaclePreset());
      setAlgorithm('astar');
      changeMode('grid');
    } else {
      setGraph(preset === 'flow' ? flowPreset() : weightedPreset());
      setAlgorithm(preset === 'flow' ? 'max-flow' : 'dijkstra');
      setDirected(preset === 'flow');
      changeMode('graph');
    }
  }

  return (
    <section className="panel visualizer" aria-labelledby="graph-title">
      <div className="visualizer-heading">
        <h2 id="graph-title">{text.graphEditor}</h2>
        <span className="muted">{input.gridSize ? text.gridSize(input.gridSize.rows, input.gridSize.cols) :
          text.graphSize(input.nodes.length, input.edges.length)}</span>
      </div>
      <GraphToolbar mode={mode} algorithm={algorithm} heuristic={heuristic} tool={tool} directed={directed}
        weight={weight} onMode={changeMode} onAlgorithm={setAlgorithm} onHeuristic={setHeuristic}
        onTool={setTool} onDirected={setDirected} onWeight={setWeight} onPreset={loadPreset}
        onClearObstacles={() => setGrid((current) => ({
          ...current, nodes: current.nodes.map((node) => node.isObstacle ? { ...node, isObstacle: false } : node),
        }))} />
      <div className="canvas-stack graph-canvas" data-tool={tool}>
        <canvas ref={background} aria-hidden="true" />
        <canvas ref={overlay} aria-label={mode === 'grid' ? text.obstacleEditor : text.weightedEditor}
          aria-describedby="graph-editor-help" />
      </div>
      <div className="canvas-legend">
        <span><i className="legend-active" />{text.active}</span>
        <span><i className="legend-frontier" />{text.frontier}</span>
        <span><i className="legend-visited" />{text.visited}</span>
        <span><i className="legend-path" />{text.path}</span>
        <span>{text.endpoints}</span>
      </div>
    </section>
  );
}
