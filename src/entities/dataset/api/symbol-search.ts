'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';

import { apiClient } from '@/shared/api';

import { type RunDataset, toRunDatasets } from '../model/run-dataset';
import { datasetKeys } from './dataset-queries';

const SEARCH_LIMIT = 50;
/** Longest query Market Data accepts. */
export const MAX_SYMBOL_QUERY_LENGTH = 200;

/**
 * Runnable datasets whose symbol or name contains `query`, searched by
 * Market Data (GET /data/symbols?q=). Idle for an empty query.
 */
export function useSymbolSearch(query: string) {
  const q = query.trim().slice(0, MAX_SYMBOL_QUERY_LENGTH);
  return useQuery({
    queryKey: [...datasetKeys.all, 'symbol-search', q] as const,
    queryFn: async (): Promise<readonly RunDataset[]> => {
      const page = await apiClient.getMarketSymbols({ q, limit: SEARCH_LIMIT });
      return toRunDatasets(page.items ?? []);
    },
    enabled: q !== '',
    staleTime: 60_000,
    // Keep the previous results on screen while the next query loads.
    placeholderData: keepPreviousData,
  });
}
