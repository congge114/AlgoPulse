import { useCallback, useEffect, useRef, useState } from 'react';
import type { TimelineController } from '../../core/types/timeline';
import type { WorkerResponse } from '../../core/types/worker';
import { rules } from '../../worker/ruleDefinitions';
import type { RuleId, TraceJob } from '../../worker/ruleDefinitions';
import { WorkerPoolManager } from '../../worker/WorkerPoolManager';

export type TraceError = Extract<WorkerResponse, { type: 'RUN_ERROR' }>;
type RunStatus = { readonly type: 'idle' | 'running' } | { readonly type: 'error'; readonly error: TraceError };

export function useTraceRunner(timeline: TimelineController) {
  const pool = useRef<WorkerPoolManager | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const serial = useRef(0);
  const activeJob = useRef<TraceJob | null>(null);
  const activeCode = useRef<Partial<Record<RuleId, string>>>({});
  const [job, setJob] = useState<TraceJob | null>(null);
  const [status, setStatus] = useState<RunStatus>({ type: 'idle' });
  const [traceSource, setTraceSource] = useState<string | null>(null);

  const cancel = useCallback(() => {
    serial.current++;
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = null;
    pool.current?.cancel();
  }, []);

  useEffect(() => () => {
    cancel();
    pool.current?.dispose();
    pool.current = null;
    timeline.clear();
  }, [cancel, timeline]);

  const launch = useCallback((next: TraceJob, userCode?: string, delayMs = 0) => {
    cancel();
    const generation = serial.current;
    timeline.pause();
    setStatus({ type: 'running' });
    const execute = async () => {
      timer.current = null;
      pool.current ??= new WorkerPoolManager();
      const response = await pool.current.run({
        ...next, domain: rules[next.algorithmId].domain, userCode, maxSteps: 30_000,
      });
      if (generation !== serial.current) return;
      if (response.type === 'RUN_ERROR') {
        setStatus({ type: 'error', error: response });
        return;
      }
      try {
        timeline.loadTrace(response.snapshots);
      } catch (failure: unknown) {
        setStatus({ type: 'error', error: {
          type: 'RUN_ERROR', runId: response.runId, errorKind: 'RUNTIME',
          message: failure instanceof Error ? failure.message : String(failure),
        } });
        return;
      }
      if (userCode === undefined) delete activeCode.current[next.algorithmId];
      else activeCode.current[next.algorithmId] = userCode;
      setTraceSource(userCode ?? rules[next.algorithmId].source);
      setStatus({ type: 'idle' });
    };
    if (delayMs > 0) timer.current = setTimeout(() => { void execute(); }, delayMs);
    else void execute();
  }, [cancel, timeline]);

  const onTrace = useCallback((next: TraceJob, delayMs?: number) => {
    activeJob.current = next;
    setJob(next);
    setTraceSource(null);
    timeline.clear();
    launch(next, activeCode.current[next.algorithmId], delayMs);
  }, [launch, timeline]);

  function runCode(code?: string): void {
    const current = activeJob.current;
    if (current) launch(current, code);
  }

  function resetView(): void {
    cancel();
    activeJob.current = null;
    setJob(null);
    setTraceSource(null);
    setStatus({ type: 'idle' });
    timeline.clear();
  }

  return { job, status, traceSource, onTrace, runCode, resetView };
}
