import type { ReportData } from './report-document';

export function renderLocalReport(
  data: ReportData,
  signal: AbortSignal
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    signal.throwIfAborted();
    const worker = new Worker(new URL('./report.worker.ts', import.meta.url), {
      type: 'module',
    });
    function cleanup() {
      signal.removeEventListener('abort', abort);
      worker.terminate();
    }
    function abort() {
      cleanup();
      reject(signal.reason);
    }
    function fail() {
      cleanup();
      reject(new Error('La génération du rapport PDF a échoué.'));
    }
    worker.onmessage = (event: MessageEvent<Blob | null>) => {
      if (!event.data) return fail();
      cleanup();
      resolve(event.data);
    };
    worker.onerror = fail;
    worker.onmessageerror = fail;
    signal.addEventListener('abort', abort, { once: true });
    worker.postMessage(data);
  });
}
