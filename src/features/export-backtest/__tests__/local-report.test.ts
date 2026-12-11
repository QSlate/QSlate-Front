import { PDFDocument } from 'pdf-lib';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { EMPTY_METRICS, parseTrades } from '@/entities/backtest';
import { apiClient, ApiError } from '@/shared/api';

import * as localReport from '../model/local-report';
import { performancePdf } from '../model/performance-pdf';
import {
  createReportPdf,
  type ReportData,
  tradeSortino,
} from '../model/report-document';

const input = { strategy_id: 'strategy', dataset_id: 'prices' };
const data: ReportData = {
  input,
  result: {
    id: 'run',
    metrics: EMPTY_METRICS,
    equity: [],
    trades: [],
    truncated: false,
  },
};
const signal = new AbortController().signal;
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('PDF performance figures', () => {
  const trades = (...values: (number | null)[]) =>
    parseTrades(
      values.map((pnl_usd) => ({ entry_date: '2025-01-01', pnl_usd }))
    );

  it('calculates downside deviation over all trades at a zero target', () => {
    expect(tradeSortino(trades(2, -1, 0), 3)).toBeCloseTo(1 / Math.sqrt(3));
    expect(tradeSortino(trades(-1, -1), 2)).toBe(-1);
  });

  it('leaves undefined or incomplete ratios unavailable', () => {
    expect(tradeSortino([], 0)).toBeNull();
    expect(tradeSortino(trades(1, 0), 2)).toBeNull();
    expect(tradeSortino(trades(-1, null), 2)).toBeNull();
    expect(tradeSortino(trades(-1), 2)).toBeNull();
  });

  it.each([0, 1, 12])(
    'writes a readable PDF for %i years of observations',
    async (years) => {
      const equity = Array.from({ length: years }, (_, i) => ({
        time: Date.UTC(2000 + i, 0, 1) / 1000,
        equity: 1000 + i,
        drawdownPct: 0,
      }));
      const file = await createReportPdf({
        input,
        result: { ...data.result, equity },
      });
      expect(file.type).toBe('application/pdf');
      const pdf = await PDFDocument.load(await file.arrayBuffer());
      expect(pdf.getTitle()).toBe('Rapport de performance du backtest');
      expect(pdf.getPageCount()).toBe(years > 6 ? 2 : 1);
    }
  );
});

function missingExportRoute() {
  vi.spyOn(apiClient, 'createBacktestPdf').mockRejectedValue(
    new ApiError(404, 'http_error', 'Not Found')
  );
  vi.spyOn(apiClient, 'getBacktestStatus').mockResolvedValue({
    backtest_id: 'run',
    status: 'completed',
    input,
    progress: 100,
    created_at: '',
    updated_at: '',
  });
  vi.spyOn(apiClient, 'getBacktestSummary').mockResolvedValue({
    backtest_id: 'run',
    metrics: {},
  });
  return vi.spyOn(apiClient, 'getBacktestArtifact');
}

describe('local generation when the export route is missing', () => {
  it('fetches the selected run through the last page before rendering', async () => {
    const pages = missingExportRoute().mockImplementation(
      async (_id, kind, options) => {
        const page = Number(options?.cursor ?? 0);
        if (kind === 'trades' && page < 100)
          return { items: [], next_cursor: String(page + 1) };
        return { items: [] };
      }
    );
    const file = new Blob(['report']);
    const render = vi
      .spyOn(localReport, 'renderLocalReport')
      .mockResolvedValue(file);
    const progress = vi.fn();
    expect(await performancePdf('run', signal, progress)).toBe(file);
    expect(pages).toHaveBeenCalledWith('run', 'trades', {
      limit: 1000,
      cursor: '100',
      signal,
    });
    expect(render).toHaveBeenCalledWith(data, signal);
    expect(progress.mock.calls).toEqual([
      ['Lecture des résultats du backtest…'],
      ['Mise en page du rapport PDF…'],
    ]);
  });

  it('rejects incomplete pagination before launching the worker', async () => {
    missingExportRoute().mockResolvedValue({
      items: [],
      next_cursor: 'repeated',
    });
    const render = vi.spyOn(localReport, 'renderLocalReport');
    await expect(performancePdf('run', signal, vi.fn())).rejects.toThrow(
      /incomplets/
    );
    expect(render).not.toHaveBeenCalled();
  });

  it('preserves server failures other than a missing export route', async () => {
    const error = new ApiError(503, 'http_error', 'Unavailable');
    vi.spyOn(apiClient, 'createBacktestPdf').mockRejectedValue(error);
    const status = vi.spyOn(apiClient, 'getBacktestStatus');
    await expect(performancePdf('run', signal, vi.fn())).rejects.toBe(error);
    expect(status).not.toHaveBeenCalled();
  });

  it('terminates the worker on cancellation without delivering a file', async () => {
    const terminate = vi.fn();
    vi.stubGlobal(
      'Worker',
      class {
        terminate = terminate;
        postMessage() {}
      }
    );
    const session = new AbortController();
    const pending = localReport.renderLocalReport(data, session.signal);
    session.abort();
    await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
    expect(terminate).toHaveBeenCalledOnce();
  });
});
