// @vitest-environment jsdom
import { QueryClientProvider } from '@tanstack/react-query';
import { cleanup, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { RunDataset } from '@/entities/dataset';
import { apiClient } from '@/shared/api';
import { createTestQueryClient } from '@/shared/lib/test';

import { formulaWindow, useFormulaData } from '../model/use-formula-data';

const LAST_CANDLE = '2025-03-18T12:00:00Z';
const LAST = Date.parse(LAST_CANDLE) / 1000;

vi.mock('@/entities/dataset', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/entities/dataset')>()),
  useDatasetCoverageEnd: () => ({
    data: LAST_CANDLE,
    isLoading: false,
    isError: false,
  }),
}));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

function dataset(resolution: string | null): RunDataset {
  return {
    id: 'd',
    versionId: 'v',
    name: 'Bitcoin',
    symbol: 'BTC/USDT',
    resolution,
    source: 'public',
  };
}

describe('formulaWindow', () => {
  it.each([
    ['15m', 47 * 900],
    ['1h', 47 * 3_600],
    ['4h', 47 * 14_400],
    ['1d', 47 * 86_400],
  ])('spans 48 %s candles', (resolution, span) => {
    expect(formulaWindow(LAST, resolution)).toEqual({
      from: LAST - span,
      to: LAST + 1,
    });
  });

  it('reads a dataset without resolution daily', () => {
    expect(formulaWindow(LAST, null).from).toBe(LAST - 47 * 86_400);
  });
});

describe('useFormulaData', () => {
  it('requests about 12 hours of candles for a 15-minute dataset', async () => {
    const history = vi
      .spyOn(apiClient, 'getMarketHistory')
      .mockResolvedValue({ symbol: 'BTC/USDT', resolution: '15m', items: [] });
    const client = createTestQueryClient();
    const wrapper = ({ children }: { readonly children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
    renderHook(() => useFormulaData(dataset('15m')), { wrapper });
    await waitFor(() => expect(history).toHaveBeenCalledTimes(1));
    expect(history.mock.calls[0]?.[0]).toMatchObject({
      resolution: '15m',
      start: '2025-03-18T00:15:00.000Z',
      end: '2025-03-18T12:00:01.000Z',
    });
  });
});
