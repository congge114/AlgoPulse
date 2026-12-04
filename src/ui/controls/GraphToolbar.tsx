import { useI18n } from '../i18n';
import type { Dictionary } from '../i18n';
import type { GraphAlgorithmId, GraphState, HeuristicType } from '../../core/types/graph';
import type { GraphTool } from '../../renderer/canvas/GraphRenderer';

type StringKey = { [Key in keyof Dictionary]: Dictionary[Key] extends string ? Key : never }[keyof Dictionary];
type ToolLabel = readonly [GraphTool, StringKey, StringKey];

const graphTools: readonly ToolLabel[] = [
  ['move', 'move', 'moveHelp'],
  ['node', 'addNode', 'nodeHelp'],
  ['edge', 'addEdge', 'edgeHelp'],
  ['delete', 'delete', 'deleteHelp'],
  ['start', 'setStart', 'startNodeHelp'],
  ['target', 'setTarget', 'targetNodeHelp'],
];

const gridTools: readonly ToolLabel[] = [
  ['paint', 'paintWalls', 'paintHelp'],
  ['erase', 'eraseWalls', 'eraseHelp'],
  ['start', 'setStart', 'startCellHelp'],
  ['target', 'setTarget', 'targetCellHelp'],
];

interface GraphToolbarProps {
  readonly mode: GraphState['mode'];
  readonly algorithm: GraphAlgorithmId;
  readonly heuristic: HeuristicType;
  readonly tool: GraphTool;
  readonly directed: boolean;
  readonly weight: number;
  readonly onMode: (mode: GraphState['mode']) => void;
  readonly onAlgorithm: (algorithm: GraphAlgorithmId) => void;
  readonly onHeuristic: (heuristic: HeuristicType) => void;
  readonly onTool: (tool: GraphTool) => void;
  readonly onDirected: (directed: boolean) => void;
  readonly onWeight: (weight: number) => void;
  readonly onPreset: (preset: 'weighted' | 'flow' | 'obstacles') => void;
  readonly onClearObstacles: () => void;
}

export function GraphToolbar(props: GraphToolbarProps) {
  const { text } = useI18n();
  const tools = props.mode === 'graph' ? graphTools : gridTools;
  const activeTool = tools.find(([id]) => id === props.tool);
  const edgeValue = props.algorithm === 'max-flow' ? text.capacity : text.weight;
  return (
    <div className="graph-toolbar">
      <div className="toolbar-row">
        <label>{text.mode}
          <select className="control" value={props.mode} onChange={(event) =>
            props.onMode(event.currentTarget.value === 'grid' ? 'grid' : 'graph')}>
            <option value="graph">{text.graphMode}</option>
            <option value="grid">{text.obstacleGrid}</option>
          </select>
        </label>
        <label>{text.algorithm}
          <select className="control" value={props.algorithm} onChange={(event) => {
            const value = event.currentTarget.value;
            if (value === 'dijkstra' || value === 'astar' || value === 'max-flow') props.onAlgorithm(value);
          }}>
            <option value="dijkstra">{text.dijkstra}</option>
            <option value="astar">{text.astar}</option>
            <option value="max-flow">{text.maxFlow}</option>
          </select>
        </label>
        {props.algorithm === 'astar' && <label>{text.heuristic}
          <select className="control" value={props.heuristic} onChange={(event) =>
            props.onHeuristic(event.currentTarget.value === 'euclidean' ? 'euclidean' : 'manhattan')}>
            <option value="manhattan">{text.manhattan}</option>
            <option value="euclidean">{text.euclidean}</option>
          </select>
        </label>}
        <label>{text.preset}
          <select className="control" value="" onChange={(event) => {
            const value = event.currentTarget.value;
            if (value === 'weighted' || value === 'flow' || value === 'obstacles') props.onPreset(value);
          }}>
            <option value="">{text.loadPreset}</option>
            <option value="weighted">{text.weightedGraph}</option>
            <option value="flow">{text.flowPreset}</option>
            <option value="obstacles">{text.obstacleCourse}</option>
          </select>
        </label>
      </div>
      <div className="toolbar-row" role="group" aria-label={text.editingTools}>
        {tools.map(([id, label]) => (
          <button key={id} type="button" className="control tool" aria-pressed={props.tool === id}
            onClick={() => props.onTool(id)}>{text[label]}</button>
        ))}
        {props.mode === 'grid' && <button type="button" className="control" onClick={props.onClearObstacles}>{text.clearWalls}</button>}
      </div>
      <div className="edit-options">
        <p id="graph-editor-help" className="muted">{activeTool && text[activeTool[2]]}</p>
        {props.mode === 'graph' && props.tool === 'edge' && (
          <div className="toolbar-row">
            <label>{text.newEdge}
              <select className="control" value={String(props.directed)} onChange={(event) =>
                props.onDirected(event.currentTarget.value === 'true')}>
                <option value="false">{text.undirected}</option>
                <option value="true">{text.directed}</option>
              </select>
            </label>
            <label>{edgeValue}
              <input className="control edge-weight" aria-label={edgeValue}
                type="number" min="0" max="9999" step="any" value={props.weight} onChange={(event) => {
                  const value = event.currentTarget.valueAsNumber;
                  if (Number.isFinite(value) && value >= 0 && value <= 9999) props.onWeight(value);
                }} />
            </label>
          </div>
        )}
      </div>
    </div>
  );
}
