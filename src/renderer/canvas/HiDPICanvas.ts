export interface CanvasSize {
  readonly width: number;
  readonly height: number;
  readonly dpr: number;
}

// Align the center of a one-device-pixel stroke to a physical pixel.
export function snapPixel(coord: number, dpr: number): number {
  return (Math.floor(coord * dpr) + 0.5) / dpr;
}

export class HiDPICanvas {
  readonly context: CanvasRenderingContext2D;
  size: CanvasSize = { width: 0, height: 0, dpr: 1 };
  private readonly resizeObserver: ResizeObserver;
  private resolution: MediaQueryList | undefined;

  constructor(readonly canvas: HTMLCanvasElement, private readonly onResize: () => void) {
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas 2D is unavailable');
    this.context = context;
    this.resizeObserver = new ResizeObserver(this.resize);
    this.resizeObserver.observe(canvas);
    this.watchResolution();
    this.resize();
  }

  clear(): void {
    this.context.clearRect(0, 0, this.size.width, this.size.height);
  }

  dispose(): void {
    this.resizeObserver.disconnect();
    this.resolution?.removeEventListener('change', this.onResolutionChange);
  }

  private resize = (): void => {
    const { width, height } = this.canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    if (width === this.size.width && height === this.size.height && dpr === this.size.dpr) return;

    this.canvas.width = Math.round(width * dpr);
    this.canvas.height = Math.round(height * dpr);
    this.context.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.size = { width, height, dpr };
    this.onResize();
  };

  private onResolutionChange = (): void => {
    this.watchResolution();
    this.resize();
  };

  private watchResolution(): void {
    this.resolution?.removeEventListener('change', this.onResolutionChange);
    this.resolution = window.matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`);
    this.resolution.addEventListener('change', this.onResolutionChange);
  }
}
