import type { GraphEdge, GraphNode } from '../../core/types/graph';

export interface Point { readonly x: number; readonly y: number }
export interface EdgeSegment { readonly edge: GraphEdge; readonly from: Point; readonly to: Point }

export function arrowHead(
  context: CanvasRenderingContext2D, tip: Point, angle: number, size: number,
): void {
  context.beginPath();
  context.moveTo(tip.x, tip.y);
  context.lineTo(tip.x - size * Math.cos(angle - 0.48), tip.y - size * Math.sin(angle - 0.48));
  context.lineTo(tip.x - size * Math.cos(angle + 0.48), tip.y - size * Math.sin(angle + 0.48));
  context.closePath();
  context.fill();
}

export function edgeSegments(
  edges: readonly GraphEdge[], nodes: ReadonlyMap<string, GraphNode>,
  position: (node: GraphNode) => Point, radius: number,
): EdgeSegment[] {
  const groups = new Map<string, GraphEdge[]>();
  for (const edge of edges) {
    const key = JSON.stringify([edge.source, edge.target].sort());
    const group = groups.get(key);
    if (group) group.push(edge);
    else groups.set(key, [edge]);
  }
  const segments: EdgeSegment[] = [];
  for (const group of groups.values()) {
    group.forEach((edge, index) => {
      const source = nodes.get(edge.source);
      const target = nodes.get(edge.target);
      if (!source || !target) return;
      const start = position(source);
      const end = position(target);
      const length = Math.hypot(end.x - start.x, end.y - start.y);
      if (length < 1) return;
      const x = (end.x - start.x) / length;
      const y = (end.y - start.y) / length;
      const offset = (index - (group.length - 1) / 2) * 13 * (edge.source < edge.target ? 1 : -1);
      const trim = Math.min(length / 3, Math.sqrt(Math.max(radius * radius - offset * offset, 16)));
      segments.push({
        edge,
        from: { x: start.x + x * trim - y * offset, y: start.y + y * trim + x * offset },
        to: { x: end.x - x * trim - y * offset, y: end.y - y * trim + x * offset },
      });
    });
  }
  return segments;
}

export function segmentDistance(point: Point, { from, to }: EdgeSegment): number {
  const x = to.x - from.x;
  const y = to.y - from.y;
  const projection = Math.max(0, Math.min(1, ((point.x - from.x) * x + (point.y - from.y) * y) / (x * x + y * y)));
  return Math.hypot(point.x - from.x - projection * x, point.y - from.y - projection * y);
}

export function strokeEdge(context: CanvasRenderingContext2D, { from, to, edge }: EdgeSegment): void {
  context.beginPath();
  context.moveTo(from.x, from.y);
  context.lineTo(to.x, to.y);
  context.stroke();
  if (edge.directed) arrowHead(context, to, Math.atan2(to.y - from.y, to.x - from.x), 8);
}
