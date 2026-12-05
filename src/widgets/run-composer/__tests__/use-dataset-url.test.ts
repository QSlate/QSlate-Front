// @vitest-environment jsdom
import { renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { RunDataset } from '@/entities/dataset';

import { useDatasetUrl } from '../model/use-dataset-url';

function dataset(id: string, symbol: string, resolution: string): RunDataset {
  return { id, versionId: 'v', name: id, symbol, resolution, source: 'public' };
}

const AAPL = dataset('aapl', 'AAPL@1d', '1d');
const BTC = dataset('btc', 'BTC/USDT@1h', '1h');
const DATASETS = [AAPL, BTC];

function visit(search: string) {
  window.history.replaceState(null, '', `/lab${search}`);
}

afterEach(() => {
  visit('');
});

describe('useDatasetUrl', () => {
  it('restores the dataset of a link once the datasets are known', () => {
    visit('?dashboard=d1&symbol=btc-usdt&tf=1h');
    const select = vi.fn();
    const loading: Parameters<typeof useDatasetUrl>[0] = {
      datasets: [],
      dataset: null,
      loading: true,
      select,
    };
    const { rerender } = renderHook((props) => useDatasetUrl(props), {
      initialProps: loading,
    });
    expect(select).not.toHaveBeenCalled();

    rerender({ datasets: DATASETS, dataset: AAPL, loading: false, select });
    expect(select).toHaveBeenCalledWith('btc');
  });

  it('writes every change in the URL and keeps the other parameters', () => {
    visit('?dashboard=d1');
    const select = vi.fn();
    const { rerender } = renderHook((props) => useDatasetUrl(props), {
      initialProps: {
        datasets: DATASETS,
        dataset: AAPL,
        loading: false,
        select,
      },
    });
    expect(window.location.search).toBe('?dashboard=d1&symbol=AAPL&tf=1d');

    rerender({ datasets: DATASETS, dataset: BTC, loading: false, select });
    expect(window.location.search).toBe('?dashboard=d1&symbol=BTC-USDT&tf=1h');
    expect(select).not.toHaveBeenCalled();
  });

  it('ignores a link to a dataset the user cannot run', () => {
    visit('?symbol=TSLA');
    const select = vi.fn();
    renderHook(() =>
      useDatasetUrl({
        datasets: DATASETS,
        dataset: AAPL,
        loading: false,
        select,
      })
    );
    expect(select).not.toHaveBeenCalled();
    expect(window.location.search).toBe('?symbol=AAPL&tf=1d');
  });
});
