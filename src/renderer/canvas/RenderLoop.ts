export class RenderLoop {
  private pending: number | null = null;
  private disposed = false;

  // Returning true keeps the scheduler alive for the next frame.
  constructor(private readonly render: (now: number) => boolean) {}

  markDirty(): void {
    if (this.pending === null && !this.disposed) {
      this.pending = requestAnimationFrame(this.onFrame);
    }
  }

  dispose(): void {
    this.disposed = true;
    if (this.pending !== null) cancelAnimationFrame(this.pending);
    this.pending = null;
  }

  private onFrame = (now: number): void => {
    this.pending = null;
    if (!this.disposed && this.render(now)) this.markDirty();
  };
}
