import { afterEach, describe, expect, it, vi } from 'vitest';

import { apiClient, ApiError, type ExportJob } from '@/shared/api';

import { performancePdf } from '../model/performance-pdf';
import { tradesCsv } from '../model/trades-csv';

const signal = new AbortController().signal;
const missing = new ApiError(404, 'http_error', 'Not Found');
const ready: ExportJob = {
  job_id: 'job',
  status: 'completed',
  download_url: 'https://reports.example.com/signed.pdf',
  expires_at: null,
};
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('trade CSV', () => {
  it('uses the server file when available', async () => {
    const blob = new Blob(['id\n']);
    vi.spyOn(apiClient, 'getBacktestTradesCsv').mockResolvedValue(blob);
    expect(await tradesCsv('run', signal)).toBe(blob);
  });
  it('follows the complete cursor chain and preserves raw trade values', async () => {
    vi.spyOn(apiClient, 'getBacktestTradesCsv').mockRejectedValue(missing);
    const pages = vi
      .spyOn(apiClient, 'getBacktestTrades')
      .mockResolvedValueOnce({
        items: [
          {
            id: 'a',
            entry_date: '2026-12-01T01:02:03.456Z',
            entry_price: '10.01234',
            pnl_usd: -2.75,
            exit_reason: 'quoted, "value"',
          },
        ],
        next_cursor: 'next',
      })
      .mockResolvedValueOnce({
        items: [
          {
            id: 'b',
            exit_date: '2026-12-02T01:00:00Z',
            exit_price: 0,
            pnl_pct: '-1.25',
            exit_reason: '=formula',
          },
        ],
      });
    const file = await tradesCsv('run', signal);
    expect(pages).toHaveBeenNthCalledWith(2, 'run', {
      limit: 1000,
      cursor: 'next',
      signal,
    });
    const [header, a, b] = (await file.text()).split('\r\n');
    expect(header.split(',')).toHaveLength(12);
    expect(a).toBe(
      'a,,2026-12-01T01:02:03.456Z,,10.01234,,,,-2.75,,,"quoted, ""value"""'
    );
    expect(b).toBe("b,,,2026-12-02T01:00:00Z,,0,,,,-1.25,,'=formula");
  });
  it('downloads headers for a finished run with no trades', async () => {
    vi.spyOn(apiClient, 'getBacktestTradesCsv').mockRejectedValue(missing);
    vi.spyOn(apiClient, 'getBacktestTrades').mockResolvedValue({ items: [] });
    expect(
      (await (await tradesCsv('r', signal)).text()).trim().split('\n')
    ).toHaveLength(1);
  });
  it('refuses partial or looping pages', async () => {
    vi.spyOn(apiClient, 'getBacktestTradesCsv').mockRejectedValue(missing);
    const pages = vi
      .spyOn(apiClient, 'getBacktestTrades')
      .mockResolvedValue({ items: [], next_cursor: 'repeat' });
    await expect(tradesCsv('r', signal)).rejects.toThrow(/Pagination/);
    pages
      .mockResolvedValueOnce({ items: [{ id: 'a' }], next_cursor: '2' })
      .mockRejectedValueOnce(new TypeError('offline'));
    await expect(tradesCsv('r', signal)).rejects.toThrow('offline');
  });
  it('keeps access failures visible', async () => {
    vi.spyOn(apiClient, 'getBacktestTradesCsv').mockRejectedValue(
      new ApiError(403, 'forbidden', 'Denied')
    );
    const pages = vi.spyOn(apiClient, 'getBacktestTrades');
    await expect(tradesCsv('r', signal)).rejects.toThrow('Denied');
    expect(pages).not.toHaveBeenCalled();
  });
});

describe('performance report job', () => {
  it('announces transitions, retries a transient poll and downloads the signed file without credentials', async () => {
    vi.useFakeTimers();
    vi.spyOn(apiClient, 'createBacktestPdf').mockResolvedValue({
      ...ready,
      status: 'queued',
    });
    const poll = vi
      .spyOn(apiClient, 'getExportJob')
      .mockRejectedValueOnce(new TypeError('offline'))
      .mockResolvedValueOnce({ ...ready, status: 'running' })
      .mockResolvedValueOnce(ready);
    const request = vi.fn().mockResolvedValue(new Response('%PDF-1.7\n'));
    vi.stubGlobal('fetch', request);
    const notify = vi.fn();
    const result = performancePdf('r', signal, notify);
    await vi.advanceTimersByTimeAsync(4500);
    expect(await (await result).text()).toBe('%PDF-1.7\n');
    expect(notify.mock.calls).toEqual([
      ['Rapport PDF en file d’attente.'],
      ['Génération du rapport PDF en cours…'],
    ]);
    expect(poll).toHaveBeenCalledWith('job', signal);
    expect(request).toHaveBeenCalledWith(ready.download_url, {
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      cache: 'no-store',
      signal,
    });
  });
  it.each([
    [{ ...ready, status: 'failed' }, /échoué/],
    [{ ...ready, expires_at: '2000-01-01T00:00:00Z' }, /expiré/],
    [{ ...ready, expires_at: 'invalid' }, /invalide/],
    [{ ...ready, download_url: null }, /invalide/],
    [{ ...ready, download_url: 'data:text/html,test' }, /invalide/],
  ] as const)(
    'rejects an unusable job before fetching its URL',
    async (job, error) => {
      vi.spyOn(apiClient, 'createBacktestPdf').mockResolvedValue(job);
      const request = vi.fn();
      vi.stubGlobal('fetch', request);
      await expect(performancePdf('r', signal, vi.fn())).rejects.toThrow(error);
      expect(request).not.toHaveBeenCalled();
    }
  );
  it.each([
    [403, /expiré/],
    [410, /expiré/],
    [503, /échoué/],
    [200, /invalide/],
  ] as const)(
    'rejects a storage response with status %s',
    async (status, error) => {
      vi.spyOn(apiClient, 'createBacktestPdf').mockResolvedValue(ready);
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue(new Response('<html>', { status }))
      );
      await expect(performancePdf('r', signal, vi.fn())).rejects.toThrow(error);
    }
  );
});
