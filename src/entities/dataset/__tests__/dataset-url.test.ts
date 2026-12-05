import { describe, expect, it } from 'vitest';

import { datasetUrlParams, findDatasetByUrl } from '../model/dataset-url';
import type { RunDataset } from '../model/run-dataset';

function dataset(
  id: string,
  symbol: string,
  resolution: string | null,
  source: RunDataset['source'] = 'public'
): RunDataset {
  return { id, versionId: 'v', name: id, symbol, resolution, source };
}

const BTC_1H = dataset('btc-1h', 'BTC/USDT@1h', '1h');
const BTC_1D = dataset('btc-1d', 'BTC/USDT@1d', '1d');
const AAPL = dataset('aapl-1d', 'AAPL@1d', '1d');
const MINE = dataset('mine', 'custom:mine', null, 'custom');

describe('dataset links', () => {
  it('names a dataset with a readable symbol and its timeframe', () => {
    expect(datasetUrlParams(BTC_1H)).toEqual({ symbol: 'BTC-USDT', tf: '1h' });
    expect(datasetUrlParams(AAPL)).toEqual({ symbol: 'AAPL', tf: '1d' });
    expect(datasetUrlParams(MINE)).toEqual({ symbol: 'custom:mine', tf: null });
  });

  it('finds the dataset of a link, case ignored', () => {
    const all = [BTC_1H, BTC_1D, AAPL, MINE];
    expect(findDatasetByUrl(all, { symbol: 'btc-usdt', tf: '1d' })).toBe(
      BTC_1D
    );
    expect(findDatasetByUrl(all, { symbol: 'BTC-USDT', tf: null })).toBe(
      BTC_1H
    );
    expect(findDatasetByUrl(all, { symbol: 'custom:mine', tf: null })).toBe(
      MINE
    );
  });

  it('ignores a link to a dataset the user cannot run', () => {
    const all = [BTC_1H, AAPL];
    expect(findDatasetByUrl(all, { symbol: 'TSLA', tf: null })).toBeNull();
    expect(findDatasetByUrl(all, { symbol: 'BTC-USDT', tf: '4h' })).toBeNull();
    expect(findDatasetByUrl(all, { symbol: null, tf: '1h' })).toBeNull();
  });
});
