'use client';

import { useEffect, useRef } from 'react';

import {
  datasetUrlParams,
  findDatasetByUrl,
  type RunDataset,
  SYMBOL_URL_PARAM,
  TIMEFRAME_URL_PARAM,
} from '@/entities/dataset';

interface DatasetUrlOptions {
  readonly datasets: readonly RunDataset[];
  readonly dataset: RunDataset | null;
  /** The dataset list is still loading: nothing is restored or written yet. */
  readonly loading: boolean;
  readonly select: (datasetId: string) => void;
}

/**
 * Keeps the composer's dataset in the URL (`/lab?symbol=BTC-USDT&tf=1h`):
 * a link restores it once the datasets are known, then every change
 * replaces the parameters, so a reload or a shared link reopens it. A
 * symbol the user cannot run is ignored.
 */
export function useDatasetUrl({
  datasets,
  dataset,
  loading,
  select,
}: DatasetUrlOptions): void {
  const restored = useRef(false);

  useEffect(() => {
    if (restored.current || loading) return;
    restored.current = true;
    const params = new URLSearchParams(window.location.search);
    const wanted = findDatasetByUrl(datasets, {
      symbol: params.get(SYMBOL_URL_PARAM),
      tf: params.get(TIMEFRAME_URL_PARAM),
    });
    if (wanted && wanted.id !== dataset?.id) select(wanted.id);
  }, [dataset?.id, datasets, loading, select]);

  const symbol = dataset ? datasetUrlParams(dataset).symbol : null;
  const tf = dataset?.resolution ?? null;

  useEffect(() => {
    if (!restored.current || loading) return;
    const url = new URL(window.location.href);
    const next = new URLSearchParams(url.search);
    if (symbol) next.set(SYMBOL_URL_PARAM, symbol);
    else next.delete(SYMBOL_URL_PARAM);
    if (symbol && tf) next.set(TIMEFRAME_URL_PARAM, tf);
    else next.delete(TIMEFRAME_URL_PARAM);
    if (next.toString() === url.searchParams.toString()) return;
    url.search = next.toString();
    window.history.replaceState(window.history.state, '', url);
  }, [loading, symbol, tf]);
}
