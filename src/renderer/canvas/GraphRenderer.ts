import { gridCellId } from '../../core/tracer/graph/graphInput';
import type { GraphInput } from '../../core/tracer/graph/graphInput';
import type { GraphNode } from '../../core/types/graph';
import type { StepSnapshot } from '../../core/types/snapshot';
import { HiDPICanvas, snapPixel } from './HiDPICanvas';
import { RenderLoop } from './RenderLoop';
import { arrowHead, edgeSegments, segmentDistance, strokeEdge } from './graphGeometry';
import type { EdgeSegment, Point } from './graphGeometry';

type GraphSnapshot = Extract<StepSnapshot, { kind: 'graph' }>;
export type GraphTool = 'move' | 'node' | 'edge' | 'delete' | 'start' | 'target' | 'paint' | 'erase';
export interface GraphScene {
  readonly input: GraphInput;
  readonly snapshot: GraphSnapshot | null;
  readonly tool: GraphTool;
  readonly directed: boolean;
  readonly weight: number;
}

type Gesture =
  | { kind: 'move'; pointerId: number; node: GraphNode; origin: Point; position: Point | null }
  | { kind: 'paint'; pointerId: number; ids: Set<string>; previous: Point };

const WORLD_WIDTH = 720;
const WORLD_HEIGHT = 420;
const PADDING = 32;
const GRID_MARGIN = 16;
const NODE_RADIUS = 17;
const numberLabel = (value: number) => String(Number(value.toFixed(2)));

export class GraphRenderer {
  private readonly background: HiDPICanvas;
  private readonly overlay: HiDPICanvas;
  private readonly loop: RenderLoop;
  private readonly motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  private staticDirty = true;
  private scene: GraphScene | null = null;
  private hovered: string | null = null;
  private selected: string | null = null;
  private gesture: Gesture | null = null;
  private segments: EdgeSegment[] = [];
  private flowUntil = 0;
  private nextId = 0;

  constructor(base: HTMLCanvasElement, canvas: HTMLCanvasElement, private readonly commit: (input: GraphInput) => void) {
    this.loop = new RenderLoop(this.render);
    this.background = new HiDPICanvas(base, this.invalidateGeometry);
    this.overlay = new HiDPICanvas(canvas, this.invalidateGeometry);
    canvas.addEventListener('pointerdown', this.pointerDown);
    canvas.addEventListener('pointermove', this.pointerMove);
    canvas.addEventListener('pointerup', this.pointerUp);
    canvas.addEventListener('pointercancel', this.cancelGesture);
    canvas.addEventListener('lostpointercapture', this.cancelGesture);
    canvas.addEventListener('pointerleave', this.pointerLeave);
  }

  update(scene: GraphScene): void {
    if (this.scene?.input !== scene.input) {
      this.selected = null;
      this.gesture = null;
      this.staticDirty = true;
    }
    if (this.scene?.tool !== scene.tool) this.selected = null;
    if (this.scene?.snapshot !== scene.snapshot) this.flowUntil = performance.now() + 420;
    this.scene = scene;
    this.loop.markDirty();
  }

  dispose(): void {
    const { canvas } = this.overlay;
    canvas.removeEventListener('pointerdown', this.pointerDown);
    canvas.removeEventListener('pointermove', this.pointerMove);
    canvas.removeEventListener('pointerup', this.pointerUp);
    canvas.removeEventListener('pointercancel', this.cancelGesture);
    canvas.removeEventListener('lostpointercapture', this.cancelGesture);
    canvas.removeEventListener('pointerleave', this.pointerLeave);
    this.loop.dispose();
    this.background.dispose();
    this.overlay.dispose();
  }

  private invalidateGeometry = (): void => {
    this.staticDirty = true;
    this.loop.markDirty();
  };

  private graphPosition(node: Point): Point {
    const { width, height } = this.overlay.size;
    return {
      x: PADDING + node.x / WORLD_WIDTH * Math.max(1, width - 2 * PADDING),
      y: PADDING + node.y / WORLD_HEIGHT * Math.max(1, height - 2 * PADDING),
    };
  }

  private worldPosition(point: Point): Point {
    const { width, height } = this.overlay.size;
    return {
      x: WORLD_WIDTH * Math.max(0, Math.min(1, (point.x - PADDING) / Math.max(1, width - 2 * PADDING))),
      y: WORLD_HEIGHT * Math.max(0, Math.min(1, (point.y - PADDING) / Math.max(1, height - 2 * PADDING))),
    };
  }

  private gridMetrics() {
    const { width, height } = this.overlay.size;
    const { rows, cols } = this.scene?.input.gridSize ?? { rows: 1, cols: 1 };
    const cell = Math.max(1, Math.min((width - 2 * GRID_MARGIN) / cols, (height - 2 * GRID_MARGIN) / rows));
    return { rows, cols, cell, left: (width - cols * cell) / 2, top: (height - rows * cell) / 2 };
  }

  private position = (node: GraphNode): Point => {
    if (this.scene?.input.mode === 'grid' && node.gridPos) {
      const { cell, left, top } = this.gridMetrics();
      return { x: left + (node.gridPos.col + 0.5) * cell, y: top + (node.gridPos.row + 0.5) * cell };
    }
    if (this.gesture?.kind === 'move' && this.gesture.node.id === node.id && this.gesture.position) {
      return this.graphPosition(this.gesture.position);
    }
    return this.graphPosition(node);
  };

  private eventPoint(event: PointerEvent): Point {
    const rect = this.overlay.canvas.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  private hitNode(point: Point): GraphNode | undefined {
    const nodes = this.scene?.input.nodes ?? [];
    if (this.scene?.input.mode === 'grid') {
      const { cell, left, top, rows, cols } = this.gridMetrics();
      const row = Math.floor((point.y - top) / cell);
      const col = Math.floor((point.x - left) / cell);
      return row >= 0 && row < rows && col >= 0 && col < cols ? nodes.find(({ id }) => id === gridCellId(row, col)) : undefined;
    }
    return [...nodes].reverse().find((node) => {
      const { x, y } = this.position(node);
      return Math.hypot(x - point.x, y - point.y) <= NODE_RADIUS + 4;
    });
  }

  private newId(prefix: string, input: GraphInput): string {
    const ids = new Set([...input.nodes, ...input.edges].map(({ id }) => id));
    let id: string;
    do { id = `${prefix}${++this.nextId}`; } while (ids.has(id));
    return id;
  }

  private pointerDown = (event: PointerEvent): void => {
    const scene = this.scene;
    if (!scene || event.button !== 0 || this.gesture) return;
    const { input, tool } = scene;
    const point = this.eventPoint(event);
    const node = this.hitNode(point);

    if (input.mode === 'grid' && (tool === 'paint' || tool === 'erase') && node) {
      this.gesture = { kind: 'paint', pointerId: event.pointerId, previous: point, ids: new Set([node.id]) };
      this.overlay.canvas.setPointerCapture(event.pointerId);
    } else if (input.mode === 'graph' && tool === 'move' && node) {
      this.gesture = { kind: 'move', pointerId: event.pointerId, node, origin: point, position: null };
      this.overlay.canvas.setPointerCapture(event.pointerId);
    } else if (input.mode === 'graph' && tool === 'node' && !node) {
      const id = this.newId('N', input);
      this.commit({ ...input, nodes: [...input.nodes, { ...this.worldPosition(point), id, label: id }] });
    } else if (input.mode === 'graph' && tool === 'edge') {
      if (node && this.selected !== null && this.selected !== node.id) {
        const id = this.newId('E', input);
        this.commit({ ...input, edges: [...input.edges, {
          id, source: this.selected, target: node.id, directed: scene.directed, weight: scene.weight, capacity: scene.weight,
        }] });
        this.selected = null;
      } else {
        this.selected = node?.id ?? null;
      }
    } else if (tool === 'delete' && input.mode === 'graph') {
      this.deleteAt(point, node, input);
    } else if ((tool === 'start' || tool === 'target') && node && !node.isObstacle) {
      const key = tool === 'start' ? 'startNodeId' : 'targetNodeId';
      if (input[key] !== node.id) this.commit({ ...input, [key]: node.id });
    }
    this.loop.markDirty();
  };

  private deleteAt(point: Point, node: GraphNode | undefined, input: GraphInput): void {
    if (node) {
      if (input.nodes.length <= 2) return;
      const nodes = input.nodes.filter(({ id }) => id !== node.id);
      const startNodeId = input.startNodeId === node.id
        ? nodes.find(({ id }) => id !== input.targetNodeId)!.id : input.startNodeId;
      const targetNodeId = input.targetNodeId === node.id
        ? nodes.find(({ id }) => id !== startNodeId)!.id : input.targetNodeId;
      this.commit({ ...input, nodes, startNodeId, targetNodeId,
        edges: input.edges.filter((edge) => edge.source !== node.id && edge.target !== node.id) });
      return;
    }
    const closest = this.segments.reduce<{ id: string | null; distance: number }>((best, segment) => {
      const distance = segmentDistance(point, segment);
      return distance < best.distance ? { id: segment.edge.id, distance } : best;
    }, { id: null, distance: 10 });
    if (closest.id !== null) this.commit({ ...input, edges: input.edges.filter(({ id }) => id !== closest.id) });
  }

  private pointerMove = (event: PointerEvent): void => {
    const point = this.eventPoint(event);
    const gesture = this.gesture;
    if (!gesture) {
      const hovered = this.hitNode(point)?.id ?? null;
      if (hovered !== this.hovered) {
        this.hovered = hovered;
        this.loop.markDirty();
      }
      return;
    }
    if (gesture.pointerId !== event.pointerId) return;
    if (gesture.kind === 'move') {
      const anchor = this.graphPosition(gesture.node);
      gesture.position = this.worldPosition({
        x: anchor.x + point.x - gesture.origin.x,
        y: anchor.y + point.y - gesture.origin.y,
      });
      this.invalidateGeometry();
    } else {
      const start = gesture.previous;
      const steps = Math.max(1, Math.ceil(Math.hypot(start.x - point.x, start.y - point.y) / (this.gridMetrics().cell / 3)));
      for (let index = 1; index <= steps; index++) {
        const ratio = index / steps;
        const node = this.hitNode({ x: start.x + (point.x - start.x) * ratio, y: start.y + (point.y - start.y) * ratio });
        if (node) gesture.ids.add(node.id);
      }
      gesture.previous = point;
      this.loop.markDirty();
    }
  };

  private pointerUp = (event: PointerEvent): void => {
    const gesture = this.gesture;
    const scene = this.scene;
    if (!gesture || !scene || gesture.pointerId !== event.pointerId) return;
    const { input } = scene;
    this.gesture = null;
    if (gesture.kind === 'move' && gesture.position) {
      const { x, y } = gesture.position;
      this.commit({ ...input, nodes: input.nodes.map((node) => node.id === gesture.node.id ? { ...node, x, y } : node) });
    } else if (gesture.kind === 'paint') {
      const isObstacle = scene.tool === 'paint';
      const nodes = input.nodes.map((node) => gesture.ids.has(node.id) &&
        node.id !== input.startNodeId && node.id !== input.targetNodeId && Boolean(node.isObstacle) !== isObstacle
        ? { ...node, isObstacle } : node);
      if (nodes.some((node, index) => node !== input.nodes[index])) this.commit({ ...input, nodes });
    }
    this.invalidateGeometry();
  };

  private cancelGesture = (event: PointerEvent): void => {
    if (this.gesture?.pointerId !== event.pointerId) return;
    this.gesture = null;
    this.invalidateGeometry();
  };

  private pointerLeave = (): void => {
    if (this.hovered === null) return;
    this.hovered = null;
    this.loop.markDirty();
  };

  private drawStatic(input: GraphInput): void {
    this.background.clear();
    const context = this.background.context;
    const { dpr } = this.background.size;
    context.strokeStyle = '#343b51';
    context.fillStyle = '#66718d';
    context.lineWidth = 1 / dpr;
    if (input.mode === 'grid') {
      this.segments = [];
      const { left, top, rows, cols, cell } = this.gridMetrics();
      context.beginPath();
      for (let col = 0; col <= cols; col++) {
        const x = snapPixel(left + col * cell, dpr);
        context.moveTo(x, top);
        context.lineTo(x, top + rows * cell);
      }
      for (let row = 0; row <= rows; row++) {
        const y = snapPixel(top + row * cell, dpr);
        context.moveTo(left, y);
        context.lineTo(left + cols * cell, y);
      }
      context.stroke();
      return;
    }

    const { width, height } = this.background.size;
    for (let y = 16; y < height; y += 24) {
      for (let x = 16; x < width; x += 24) context.fillRect(snapPixel(x, dpr), snapPixel(y, dpr), 1 / dpr, 1 / dpr);
    }
    this.segments = edgeSegments(input.edges, new Map(input.nodes.map((node) => [node.id, node])), this.position, NODE_RADIUS);
    context.lineWidth = 1.5;
    context.strokeStyle = '#5c6683';
    context.fillStyle = '#7984a4';
    this.segments.forEach((segment) => strokeEdge(context, segment));
  }

  private render = (now: number): boolean => {
    const scene = this.scene;
    if (!scene) return false;
    const { input, snapshot } = scene;
    if (this.staticDirty) {
      this.staticDirty = false;
      this.drawStatic(input);
    }

    this.overlay.clear();
    const context = this.overlay.context;
    const active = new Set(snapshot?.highlights.activeIds);
    const visited = new Set(snapshot?.highlights.visitedIds);
    const frontier = new Set(snapshot?.highlights.frontierIds);
    const path = new Set(snapshot?.highlights.pathIds);
    const activeEdges = new Set(snapshot?.highlights.activeEdgeIds);
    const flowEdges = snapshot?.state.algorithm === 'max-flow'
      ? new Map(snapshot.state.edges.map((edge) => [edge.id, edge])) : null;
    const augmenting = flowEdges !== null && activeEdges.size > 0;
    const animate = augmenting && !this.motion.matches && now < this.flowUntil;

    for (const segment of this.segments) {
      const { edge, from, to } = segment;
      const flow = flowEdges?.get(edge.id);
      const highlighted = activeEdges.has(edge.id);
      if (highlighted || flow?.flow) {
        context.strokeStyle = highlighted ? '#a7f5d0' : '#69b9ae';
        context.fillStyle = context.strokeStyle;
        context.lineWidth = highlighted ? 2.8 : 2;
        const flowDirection = snapshot?.highlights.pathIds;
        const reverse = augmenting && highlighted && flowDirection?.length
          ? flowDirection[flowDirection.indexOf(edge.target) + 1] === edge.source
          : (flow?.flow ?? 0) < 0;
        if (animate && highlighted) {
          context.setLineDash([7, 5]);
          context.lineDashOffset = (reverse ? 1 : -1) * (now / 27 % 12);
        }
        if (reverse && highlighted) {
          strokeEdge(context, { edge: { ...edge, directed: true }, from: to, to: from });
        } else {
          strokeEdge(context, segment);
          if (!edge.directed && (flow?.flow || (augmenting && highlighted))) {
            const tip = reverse ? from : to;
            const start = reverse ? to : from;
            arrowHead(context, tip, Math.atan2(tip.y - start.y, tip.x - start.x), 8);
          }
        }
        context.setLineDash([]);
      }
      this.drawEdgeLabel(context, segment, flow ? `${numberLabel(flow.flow ?? 0)}/${numberLabel(flow.capacity ?? 0)}` : numberLabel(edge.weight));
    }

    for (const node of input.nodes) {
      const { x, y } = this.position(node);
      const endpoint = node.id === input.startNodeId ? 'S' : node.id === input.targetNodeId ? 'T' : '';
      const fill = path.has(node.id) ? '#a7f5d0' : active.has(node.id) ? '#d6caff' :
        frontier.has(node.id) ? '#957de4' : visited.has(node.id) ? '#515481' : '#222a40';
      const darkText = path.has(node.id) || active.has(node.id) || frontier.has(node.id);
      if (input.mode === 'grid') {
        const { cell } = this.gridMetrics();
        const obstacle = (this.gesture?.kind === 'paint' && this.gesture.ids.has(node.id) && !endpoint)
          ? scene.tool === 'paint' : node.isObstacle;
        if (obstacle || endpoint || fill !== '#222a40' || this.hovered === node.id) {
          context.fillStyle = obstacle ? '#69718a' : endpoint ? '#b9a9ff' : fill;
          context.fillRect(x - cell / 2 + 2, y - cell / 2 + 2, cell - 4, cell - 4);
        }
        if (endpoint) this.drawText(context, endpoint, x, y, '#171326');
        continue;
      }
      context.beginPath();
      context.arc(x, y, NODE_RADIUS, 0, 2 * Math.PI);
      context.fillStyle = fill;
      context.fill();
      context.strokeStyle = node.id === this.hovered || node.id === this.selected ? '#f5f2ff' :
        endpoint ? '#b9a9ff' : '#69799c';
      context.lineWidth = node.id === this.hovered || node.id === this.selected ? 2.5 : 1.5;
      context.stroke();
      this.drawText(context, node.label, x, y, darkText ? '#171326' : '#f2f3f9');
      const distance = snapshot?.state.distances[node.id];
      if (endpoint || distance != null) {
        this.drawText(context, [endpoint, distance == null ? '' : numberLabel(distance)].filter(Boolean).join(' · '),
          x, y + NODE_RADIUS + 11, '#c5cce3');
      }
    }
    return animate;
  };

  private drawEdgeLabel(context: CanvasRenderingContext2D, { from, to }: EdgeSegment, label: string): void {
    const x = (from.x + to.x) / 2;
    const y = (from.y + to.y) / 2;
    context.font = '11px ui-monospace, monospace';
    const width = context.measureText(label).width + 8;
    context.fillStyle = '#171b27';
    context.fillRect(x - width / 2, y - 8, width, 16);
    this.drawText(context, label, x, y, '#e1e4f4', 11);
  }

  private drawText(context: CanvasRenderingContext2D, text: string, x: number, y: number, color: string, size = 12): void {
    context.font = `600 ${size}px ui-monospace, monospace`;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillStyle = color;
    context.fillText(text, x, y);
  }
}
