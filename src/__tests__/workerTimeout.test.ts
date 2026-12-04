import { afterEach, describe, expect, it, vi } from 'vitest';
import type { WorkerResponse, WorkerRunRequest } from '../core/types/worker';
import { runTracer } from '../worker/runTracer';
import { WorkerPoolManager } from '../worker/WorkerPoolManager';
import type { RunInput, WorkerPort } from '../worker/WorkerPoolManager';

const job: RunInput = {
  domain: 'dp', algorithmId: 'edit-distance', inputPayload: { source: 'kitten', target: 'sitting' }, maxSteps: 100,
};

class MockWorker implements WorkerPort {
  onmessage: WorkerPort['onmessage'] = null;
  onerror: WorkerPort['onerror'] = null;
  onmessageerror: WorkerPort['onmessageerror'] = null;
  postMessage = vi.fn<(request: WorkerRunRequest) => void>();
  terminate = vi.fn();

  respond(response: WorkerResponse): void {
    this.onmessage?.call(this as unknown as Worker, new MessageEvent('message', { data: response }));
  }
}

function harness(timeoutMs = 2000) {
  const workers: MockWorker[] = [];
  const pool = new WorkerPoolManager(timeoutMs, () => {
    const worker = new MockWorker();
    workers.push(worker);
    return worker;
  });
  return { workers, pool };
}

afterEach(() => vi.useRealTimers());

describe('WorkerPoolManager', () => {
  it('terminates a hung worker at the watchdog threshold and completes the next job on its replacement', async () => {
    vi.useFakeTimers();
    const { workers, pool } = harness(2000);
    const pending = pool.run({ ...job, userCode: 'while (true) {}' });
    let settled = false;
    void pending.then(() => { settled = true; });

    await vi.advanceTimersByTimeAsync(1999);
    expect(settled).toBe(false);
    expect(workers[0]?.terminate).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(await pending).toMatchObject({ type: 'RUN_ERROR', errorKind: 'TIMEOUT', runId: 1 });
    expect(workers[0]?.terminate).toHaveBeenCalledOnce();
    expect(workers).toHaveLength(2);

    const next = pool.run(job);
    const replacement = workers[1]!;
    replacement.respond(runTracer(replacement.postMessage.mock.calls[0]![0]));
    expect(await next).toMatchObject({ type: 'RUN_SUCCESS', runId: 2 });
    pool.dispose();
  });

  it('cancels the old run and ignores responses that race with the new run', async () => {
    vi.useFakeTimers();
    const { workers, pool } = harness();
    const older = pool.run(job);
    const first = workers[0]!;
    const oldHandler = first.onmessage!;
    const newer = pool.run(job);
    const second = workers[1]!;
    const stale: WorkerResponse = { type: 'RUN_SUCCESS', runId: 1, durationMs: 1, snapshots: [] };
    oldHandler.call(first as unknown as Worker, new MessageEvent('message', { data: stale }));
    second.respond(stale);
    expect(await older).toMatchObject({ type: 'RUN_ERROR', runId: 1, message: 'Superseded by a newer run' });
    expect(first.terminate).toHaveBeenCalledOnce();

    const response = runTracer(second.postMessage.mock.calls[0]![0]);
    second.respond(response);
    expect(await newer).toBe(response);
    pool.dispose();
  });
});

describe('Worker tracer rules', () => {
  const run = (userCode: string) => runTracer({ ...job, type: 'RUN_TRACER', runId: 7, userCode });

  it('runs a custom DP rule and reports the executed source line', () => {
    const response = run('// Choose the second candidate when available.\nreturn count > 1 ? 1 : 0;');
    expect(response.type).toBe('RUN_SUCCESS');
    if (response.type !== 'RUN_SUCCESS') throw new Error(response.message);
    const end = response.snapshots.at(-1);
    expect(end?.kind === 'dp' && end.state.values.at(-1)).toBe(13);
    expect(response.snapshots.some(({ codeLine }) => codeLine === 2)).toBe(true);
  });

  it('reports syntax, runtime, and budget errors at the editor line', () => {
    expect(run('\nreturn (')).toMatchObject({ type: 'RUN_ERROR', errorKind: 'SYNTAX', line: 2 });
    expect(run('\nreturn 1 / 0;')).toMatchObject({ type: 'RUN_ERROR', errorKind: 'RUNTIME', line: 2 });
    expect(run('while (true) {\n  emitStep();\n}')).toMatchObject({
      type: 'RUN_ERROR', errorKind: 'STEP_LIMIT', line: 2,
    });
  });

  it('limits rule capabilities to primitive inputs and allowlisted operations', () => {
    expect(run('return fetch(1);')).toMatchObject({ type: 'RUN_ERROR', errorKind: 'SYNTAX', line: 1 });
    expect(run('return Math.random();')).toMatchObject({ type: 'RUN_ERROR', errorKind: 'SYNTAX', line: 1 });
    expect(run('return globalThis === undefined ? 0 : 1;')).toMatchObject({ type: 'RUN_SUCCESS' });
  });
});
