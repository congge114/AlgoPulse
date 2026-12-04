import type { WorkerRunRequest } from '../core/types/worker';
import { runTracer } from './runTracer';

globalThis.addEventListener('message', (event: MessageEvent<WorkerRunRequest>) => {
  if (event.data?.type === 'RUN_TRACER') globalThis.postMessage(runTracer(event.data));
});
