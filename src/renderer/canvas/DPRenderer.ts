import type { DPCellCoord, DPDependency, DPTableState } from '../../core/types/dp';
import { HiDPICanvas, snapPixel } from './HiDPICanvas';
import { RenderLoop } from './RenderLoop';
import { arrowHead } from './graphGeometry';

const HEADER = 36;
const ROW_HEADER = 76;
const TRANSITION_DURATION = 220;
export const DP_MIN_CELL_WIDTH = 42;
export const DP_CELL_HEIGHT = 43;

export class DPRenderer {
  private readonly background: HiDPICanvas;
  private readonly overlay: HiDPICanvas;
  private readonly loop: RenderLoop;
  private readonly motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  private state: Readonly<DPTableState> | null = null;
  private staticDirty = true;
  private since = 0;

  constructor(base: HTMLCanvasElement, canvas: HTMLCanvasElement) {
    this.loop = new RenderLoop(this.render);
    this.background = new HiDPICanvas(base, this.invalidateLayout);
    this.overlay = new HiDPICanvas(canvas, this.invalidateLayout);
  }

  update(state: Readonly<DPTableState> | null): void {
    const prior = this.state;
    if (prior === state) return;
    if (prior?.rows !== state?.rows || prior?.cols !== state?.cols ||
      prior?.rowLabels.join('\0') !== state?.rowLabels.join('\0') ||
      prior?.colLabels.join('\0') !== state?.colLabels.join('\0')) {
      this.staticDirty = true;
    }
    this.state = state;
    this.since = performance.now();
    this.loop.markDirty();
  }

  dispose(): void {
    this.loop.dispose();
    this.background.dispose();
    this.overlay.dispose();
  }

  private invalidateLayout = (): void => {
    this.staticDirty = true;
    this.loop.markDirty();
  };

  private drawStatic(state: Readonly<DPTableState>, cellWidth: number): void {
    const { context, size: { dpr } } = this.background;
    this.background.clear();
    const width = ROW_HEADER + state.cols * cellWidth;
    const height = HEADER + state.rows * DP_CELL_HEIGHT;
    context.fillStyle = '#222a3b';
    context.fillRect(0, 0, width, HEADER);
    context.fillRect(0, HEADER, ROW_HEADER, height - HEADER);
    context.lineWidth = 1 / dpr;
    context.strokeStyle = '#414b65';
    context.beginPath();

    for (let col = 0; col <= state.cols; col++) {
      const x = snapPixel(ROW_HEADER + col * cellWidth, dpr);
      context.moveTo(x, 0);
      context.lineTo(x, height);
      if (col < state.cols) {
        this.text(context, state.colLabels[col] ?? '', x + cellWidth / 2, HEADER / 2, '#d0d6ea', cellWidth - 8);
      }
    }
    for (let row = 0; row <= state.rows; row++) {
      const y = snapPixel(HEADER + row * DP_CELL_HEIGHT, dpr);
      context.moveTo(0, y);
      context.lineTo(width, y);
      if (row < state.rows) {
        this.text(context, state.rowLabels[row] ?? '', ROW_HEADER / 2, y + DP_CELL_HEIGHT / 2, '#d0d6ea', ROW_HEADER - 8);
      }
    }
    context.stroke();
  }

  private render = (now: number): boolean => {
    this.overlay.clear();
    const state = this.state;
    if (!state) {
      this.background.clear();
      return false;
    }

    const { context, size } = this.overlay;
    const cellWidth = Math.max(DP_MIN_CELL_WIDTH, (size.width - ROW_HEADER) / state.cols);
    if (this.staticDirty) {
      this.staticDirty = false;
      this.drawStatic(state, cellWidth);
    }
    const active = state.activeCell;
    const progress = this.motion.matches ? 1 : Math.max(0, Math.min(1, (now - this.since) / TRANSITION_DURATION));
    const path = new Set(state.optimalPath.map(({ row, col }) => row * state.cols + col));
    const max = state.values.reduce<number>((highest, value) => Math.max(highest, Math.abs(value ?? 0)), 1);
    state.values.forEach((value, index) => {
      const col = index % state.cols;
      const row = Math.floor(index / state.cols);
      const x = ROW_HEADER + col * cellWidth;
      const y = HEADER + row * DP_CELL_HEIGHT;
      if (value !== null || path.has(index)) {
        context.fillStyle = path.has(index) ? '#285044' : `rgba(156, 133, 252, ${0.07 + Math.abs(value ?? 0) / max * 0.34})`;
        context.fillRect(x + 1, y + 1, cellWidth - 2, DP_CELL_HEIGHT - 2);
      }
      if (active?.row === row && active.col === col) {
        context.strokeStyle = `rgba(219, 205, 255, ${0.6 + 0.4 * progress})`;
        context.lineWidth = 2;
        context.strokeRect(x + 2, y + 2, cellWidth - 4, DP_CELL_HEIGHT - 4);
      }
    });

    if (active) {
      const ordered = [...state.dependencies].sort((a, b) => Number(a.isChosen) - Number(b.isChosen));
      ordered.forEach((dependency, index) => this.drawDependency(context, dependency, active, cellWidth, progress, index));
    }
    state.values.forEach((value, index) => {
      if (value === null) return;
      const x = ROW_HEADER + (index % state.cols + 0.5) * cellWidth;
      const y = HEADER + (Math.floor(index / state.cols) + 0.5) * DP_CELL_HEIGHT;
      this.text(context, String(value), x, y, '#f1f2f9', cellWidth - 10);
    });
    return active !== null && progress < 1;
  };

  private drawDependency(
    context: CanvasRenderingContext2D, dependency: DPDependency, target: DPCellCoord,
    cellWidth: number, progress: number, order: number,
  ): void {
    const x0 = ROW_HEADER + (dependency.col + 0.5) * cellWidth;
    const y0 = HEADER + (dependency.row + 0.5) * DP_CELL_HEIGHT;
    const x1 = ROW_HEADER + (target.col + 0.5) * cellWidth;
    const y1 = HEADER + (target.row + 0.5) * DP_CELL_HEIGHT;
    const length = Math.hypot(x1 - x0, y1 - y0);
    if (length === 0) return;

    const ux = (x1 - x0) / length;
    const uy = (y1 - y0) / length;
    const start = { x: x0 + ux * 10, y: y0 + uy * 10 };
    const tip = { x: x1 - ux * 13, y: y1 - uy * 13 };
    const bend = (order % 2 === 0 ? 1 : -1) * Math.min(length / 3, 27);
    const first = { x: start.x + (tip.x - start.x) / 3 - uy * bend, y: start.y + (tip.y - start.y) / 3 + ux * bend };
    const second = { x: tip.x - (tip.x - start.x) / 3 - uy * bend, y: tip.y - (tip.y - start.y) / 3 + ux * bend };

    context.save();
    context.globalAlpha = 0.4 + progress * 0.6;
    context.strokeStyle = dependency.isChosen ? '#a7f5d0' : '#a0abc9';
    context.fillStyle = context.strokeStyle;
    context.lineWidth = dependency.isChosen ? 2.5 : 1.5;
    context.setLineDash(dependency.isChosen ? [] : [4, 4]);
    context.beginPath();
    context.moveTo(start.x, start.y);
    context.bezierCurveTo(first.x, first.y, second.x, second.y, tip.x, tip.y);
    context.stroke();
    arrowHead(context, tip, Math.atan2(tip.y - second.y, tip.x - second.x), dependency.isChosen ? 8 : 6);
    context.restore();
  }

  private text(context: CanvasRenderingContext2D, value: string, x: number, y: number, color: string, width: number): void {
    context.font = '600 13px ui-monospace, monospace';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillStyle = color;
    context.fillText(value, x, y, width);
  }
}
