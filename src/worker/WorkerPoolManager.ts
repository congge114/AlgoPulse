import type { WorkerResponse, WorkerRunRequest } from '../core/types/worker';

export type WorkerPort = Pick<Worker, 'onmessage' | 'onerror' | 'onmessageerror' | 'postMessage' | 'terminate'>;
export type RunInput = Omit<WorkerRunRequest, 'type' | 'runId'>;

interface PendingRun {
  readonly runId: number;
  readonly timer: ReturnType<typeof setTimeout>;
  readonly resolve: (response: WorkerResponse) => void;
}

export class WorkerPoolManager {
  private worker: WorkerPort | null = null;
  private pending: PendingRun | null = null;
  private nextRunId = 0;
  private disposed = false;

  constructor(
    private readonly timeoutMs = 2000,
    private readonly createWorker = (): WorkerPort =>
      new Worker(new URL('./sandbox.worker.ts', import.meta.url), { type: 'module' }),
  ) {
    if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) throw new RangeError('Worker timeout must be positive and finite');
  }

  run(input: RunInput): Promise<WorkerResponse> {
    const runId = ++this.nextRunId;
    if (this.disposed) return Promise.resolve(this.runtimeError(runId, 'Worker manager is disposed'));
    this.cancel('Superseded by a newer run');

    let worker: WorkerPort;
    try {
      worker = this.worker ?? this.spawn();
    } catch (failure: unknown) {
      return Promise.resolve(this.runtimeError(runId, failure instanceof Error ? failure.message : String(failure)));
    }
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        if (this.pending?.runId !== runId) return;
        this.stopWorker();
        this.respawn();
        this.finish({
          type: 'RUN_ERROR', runId, errorKind: 'TIMEOUT',
          message: `Execution exceeded ${this.timeoutMs} ms. The worker was stopped.`,
        });
      }, this.timeoutMs);
      this.pending = { runId, timer, resolve };
      try {
        worker.postMessage({ ...input, type: 'RUN_TRACER', runId });
      } catch (failure: unknown) {
        this.stopWorker();
        this.finish(this.runtimeError(runId, failure instanceof Error ? failure.message : String(failure)));
      }
    });
  }

  cancel(message = 'Run canceled'): void {
    if (!this.pending) return;
    const { runId } = this.pending;
    this.stopWorker();
    this.finish(this.runtimeError(runId, message));
  }

  dispose(): void {
    this.disposed = true;
    this.cancel();
    this.stopWorker();
  }

  private spawn(): WorkerPort {
    const worker = this.createWorker();
    worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
      if (this.worker !== worker || !this.pending || event.data?.runId !== this.pending.runId) return;
      if (event.data.type === 'RUN_SUCCESS' || event.data.type === 'RUN_ERROR') this.finish(event.data);
    };
    const receiveError = (message: string) => {
      if (this.worker !== worker) return;
      this.stopWorker();
      if (this.pending) this.finish(this.runtimeError(this.pending.runId, message));
    };
    worker.onerror = (event) => { receiveError(event.message || 'Worker failed to start or execute'); };
    worker.onmessageerror = () => { receiveError('Could not deserialize the worker response'); };
    this.worker = worker;
    return worker;
  }

  private respawn(): void {
    try { this.spawn(); } catch { /* The next run can retry worker creation. */ }
  }

  private stopWorker(): void {
    const worker = this.worker;
    this.worker = null;
    if (!worker) return;
    worker.onmessage = null;
    worker.onerror = null;
    worker.onmessageerror = null;
    worker.terminate();
  }

  private finish(response: WorkerResponse): void {
    const pending = this.pending;
    if (!pending) return;
    this.pending = null;
    clearTimeout(pending.timer);
    pending.resolve(response);
  }

  private runtimeError(runId: number, message: string): WorkerResponse {
    return { type: 'RUN_ERROR', runId, errorKind: 'RUNTIME', message };
  }
}
