// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import { renderWithQuery } from '@/shared/lib/test';

import { downloadFile } from '../model/download';
import { performancePdf, ReportError } from '../model/performance-pdf';
import { tradesCsv } from '../model/trades-csv';
import { ExportActions } from '../ui/export-actions';

vi.mock('../model/performance-pdf', async (load) => ({
  ...(await load<typeof import('../model/performance-pdf')>()),
  performancePdf: vi.fn(),
}));
vi.mock('../model/trades-csv', () => ({ tradesCsv: vi.fn() }));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
  vi.useRealTimers();
});

function captureDownload() {
  const click = vi.fn<(filename: string) => void>();
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
    this: HTMLAnchorElement
  ) {
    click(this.download);
    expect(this.isConnected).toBe(true);
    expect(this.href).toBe('blob:report');
  });
  vi.stubGlobal(
    'URL',
    class extends URL {
      static createObjectURL = vi.fn(() => 'blob:report');
      static revokeObjectURL = vi.fn();
    }
  );
  return click;
}

it('downloads only once across a double click and navigation to another result', async () => {
  const click = captureDownload();
  const notify = vi.fn();
  const deferred = Promise.withResolvers<Blob>();
  vi.mocked(performancePdf).mockReturnValue(deferred.promise);
  const { unmount, queryClient } = renderWithQuery(
    <ExportActions runId="one" notify={notify} />
  );
  const button = screen.getByRole('button', {
    name: 'Exporter le rapport (PDF)',
  });
  fireEvent.click(button);
  fireEvent.click(button);
  await waitFor(() => expect(button.hasAttribute('disabled')).toBe(true));
  expect(
    screen
      .getByRole('button', { name: 'Télécharger les trades (CSV)' })
      .hasAttribute('disabled')
  ).toBe(false);
  unmount();
  renderWithQuery(<ExportActions runId="two" notify={notify} />, queryClient);
  expect(
    screen
      .getByRole('button', { name: 'Exporter le rapport (PDF)' })
      .hasAttribute('disabled')
  ).toBe(false);
  await act(async () => deferred.resolve(new Blob(['%PDF-report'])));
  await waitFor(() => expect(click).toHaveBeenCalledTimes(1));
  expect(performancePdf).toHaveBeenCalledTimes(1);
  expect(click).toHaveBeenCalledWith('backtest-one-rapport.pdf');
});

it('announces an expired link, allows a fresh job and never saves the failed download', async () => {
  const click = captureDownload();
  const notify = vi.fn();
  vi.mocked(performancePdf)
    .mockRejectedValueOnce(
      new ReportError('Le lien du PDF a expiré. Relance l’export.')
    )
    .mockResolvedValueOnce(new Blob(['%PDF-']));
  renderWithQuery(<ExportActions runId="selected" notify={notify} />);
  const button = screen.getByRole('button', {
    name: 'Exporter le rapport (PDF)',
  });
  fireEvent.click(button);
  await waitFor(() =>
    expect(notify).toHaveBeenCalledWith(
      expect.stringContaining('expiré'),
      'error'
    )
  );
  expect(click).not.toHaveBeenCalled();
  await waitFor(() => expect(button.hasAttribute('disabled')).toBe(false));
  fireEvent.click(button);
  await waitFor(() => expect(click).toHaveBeenCalledTimes(1));
  expect(performancePdf).toHaveBeenCalledTimes(2);
});

it('reports CSV errors without starting a download', async () => {
  const click = captureDownload();
  const notify = vi.fn();
  vi.mocked(tradesCsv).mockRejectedValue(new TypeError('offline'));
  renderWithQuery(<ExportActions runId="selected" notify={notify} />);
  fireEvent.click(
    screen.getByRole('button', { name: 'Télécharger les trades (CSV)' })
  );
  await waitFor(() =>
    expect(notify).toHaveBeenCalledWith(
      expect.stringContaining('trades'),
      'error'
    )
  );
  expect(click).not.toHaveBeenCalled();
});

it('removes the download anchor and revokes the object URL', () => {
  vi.useFakeTimers();
  const click = captureDownload();
  downloadFile(new Blob(['id']), 'trades.csv');
  expect(click).toHaveBeenCalledWith('trades.csv');
  expect(document.querySelector('a[download]')).toBeNull();
  vi.runAllTimers();
  expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:report');
});
