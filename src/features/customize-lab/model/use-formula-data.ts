'use client';

import {
  type RunDataset,
  useDatasetCandles,
  useDatasetCoverageEnd,
} from '@/entities/dataset';

/** Most recent 48 periods, all dates in UTC. */
export function useFormulaData(dataset: RunDataset | null) {
  const end = useDatasetCoverageEnd(dataset);
  const last = end.data ? Date.parse(end.data) / 1000 : null;
  const step = dataset?.resolution === '1h' ? 3600 : 86400;
  const candles = useDatasetCandles(
    dataset,
    last === null ? null : { from: last - 47 * step, to: last + 1 }
  );
  return {
    bars: candles.data?.candles.slice(-48),
    pending: Boolean(dataset) && (end.isLoading || candles.isLoading),
    error: end.isError || candles.isError,
  };
}
