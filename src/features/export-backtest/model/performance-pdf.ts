import {
  abortableDelay,
  fetchBacktestArtifacts,
  isTransientError,
} from '@/entities/backtest';
import { apiClient, ApiError, type ExportJob } from '@/shared/api';

import { renderLocalReport } from './local-report';

export class ReportError extends Error {}

const EXPIRED = 'Le lien du PDF a expiré. Relance l’export.';
const INVALID = 'Le service d’export a renvoyé un rapport invalide.';

async function downloadReport(
  job: ExportJob,
  signal: AbortSignal
): Promise<Blob> {
  if (job.expires_at !== null) {
    const expiry = Date.parse(job.expires_at);
    if (!Number.isFinite(expiry)) throw new ReportError(INVALID);
    if (expiry <= Date.now()) throw new ReportError(EXPIRED);
  }
  if (!job.download_url || !URL.canParse(job.download_url))
    throw new ReportError(INVALID);
  const url = new URL(job.download_url);
  if (
    !['https:', 'http:'].includes(url.protocol) ||
    url.username ||
    url.password
  ) {
    throw new ReportError(INVALID);
  }
  // A temporary storage URL authorizes this single file on its own.
  const response = await fetch(url.href, {
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    cache: 'no-store',
    signal,
  });
  if ([403, 404, 410].includes(response.status)) throw new ReportError(EXPIRED);
  if (!response.ok)
    throw new ReportError('Le téléchargement du PDF a échoué. Réessaie.');
  const file = await response.blob();
  if ((await file.slice(0, 5).text()) !== '%PDF-')
    throw new ReportError(INVALID);
  return file;
}

export async function performancePdf(
  id: string,
  signal: AbortSignal,
  onProgress: (message: string) => void
): Promise<Blob> {
  let job: ExportJob;
  try {
    job = await apiClient.createBacktestPdf(id, signal);
  } catch (error) {
    if (error instanceof ApiError && error.statusCode === 404) {
      onProgress('Lecture des résultats du backtest…');
      const [result, run] = await Promise.all([
        fetchBacktestArtifacts(id, { signal, maxPages: Infinity }),
        apiClient.getBacktestStatus(id),
      ]);
      signal.throwIfAborted();
      if (result.truncated)
        throw new ReportError(
          'Les résultats sont incomplets. Relance l’export PDF.'
        );
      onProgress('Mise en page du rapport PDF…');
      return renderLocalReport({ result, input: run.input }, signal);
    }
    throw error;
  }
  const jobId = job.job_id;
  let previousStatus: ExportJob['status'] | undefined;
  let failures = 0;
  for (;;) {
    signal.throwIfAborted();
    if (!jobId || job.job_id !== jobId) throw new ReportError(INVALID);
    if (job.status === 'completed') return downloadReport(job, signal);
    if (job.status === 'failed')
      throw new ReportError('La génération du PDF a échoué. Relance l’export.');
    if (job.status !== 'queued' && job.status !== 'running')
      throw new ReportError(INVALID);
    if (job.status !== previousStatus) {
      onProgress(
        job.status === 'queued'
          ? 'Rapport PDF en file d’attente.'
          : 'Génération du rapport PDF en cours…'
      );
      previousStatus = job.status;
    }
    await abortableDelay(1500, signal);
    try {
      job = await apiClient.getExportJob(jobId, signal);
      failures = 0;
    } catch (error) {
      if (error instanceof ApiError && [404, 410].includes(error.statusCode))
        throw new ReportError(EXPIRED);
      if (!isTransientError(error) || ++failures >= 3) throw error;
    }
  }
}
