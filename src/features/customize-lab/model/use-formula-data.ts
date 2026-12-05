'use client';

import {
  resolutionSeconds,
  type RunDataset,
  useDatasetCandles,
  useDatasetCoverageEnd,
} from '@/entities/dataset';

/** Candles a formula curve shows. */
const FORMULA_POINTS = 48;

/**
 * Unix-second bounds of the last `FORMULA_POINTS` candles ending at `last`,
 * at the dataset's own resolution.
 */
export function formulaWindow(
  last: number,
  resolution: string | null
): { readonly from: number; readonly to: number } {
  const step = resolutionSeconds(resolution);
  return { from: last - (FORMULA_POINTS - 1) * step, to: last + 1 };
}

/** Most recent 48 periods, all dates in UTC. */
export function useFormulaData(dataset: RunDataset | null) {
  const end = useDatasetCoverageEnd(dataset);
  const last = end.data ? Date.parse(end.data) / 1000 : null;
  const candles = useDatasetCandles(
    dataset,
    last === null ? null : formulaWindow(last, dataset?.resolution ?? null)
  );
  return {
    bars: candles.data?.candles.slice(-FORMULA_POINTS),
    pending: Boolean(dataset) && (end.isLoading || candles.isLoading),
    error: end.isError || candles.isError,
  };
}
