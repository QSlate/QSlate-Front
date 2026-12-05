// @vitest-environment jsdom
import { QueryClientProvider } from '@tanstack/react-query';
import { cleanup, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { apiClient } from '@/shared/api';
import { createTestQueryClient } from '@/shared/lib/test';

import { useSymbolSearch } from '../api/symbol-search';
import { assetClassOf } from '../model/asset-class';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

describe('assetClassOf', () => {
  it.each([
    ['BTC/USDT@1h', 'crypto'],
    ['ETH/BTC', 'crypto'],
    ['EUR/USD@1d', 'forex'],
    ['gbp/jpy', 'forex'],
    ['AAPL@1d', 'equity'],
    ['MSFT', 'equity'],
  ])('reads %s as %s', (symbol, expected) => {
    expect(assetClassOf({ symbol, source: 'public' })).toBe(expected);
  });

  it('keeps uploads apart, whatever their symbol', () => {
    expect(assetClassOf({ symbol: 'BTC/USDT', source: 'custom' })).toBe(
      'custom'
    );
  });
});

describe('useSymbolSearch', () => {
  function wrapper({ children }: { readonly children: ReactNode }) {
    return (
      <QueryClientProvider client={createTestQueryClient()}>
        {children}
      </QueryClientProvider>
    );
  }

  it('asks Market Data for the trimmed query and keeps runnable datasets', async () => {
    const symbols = vi.spyOn(apiClient, 'getMarketSymbols').mockResolvedValue({
      items: [
        {
          symbol: 'BTC/USDT@1h',
          name: 'Bitcoin',
          dataset_id: 'btc-1h',
          version_id: 'v1',
          resolution: '1h',
          live: false,
        },
        { symbol: 'BTC/USDT', name: 'Live', live: true },
      ],
    });
    const { result } = renderHook(() => useSymbolSearch('  btc '), {
      wrapper,
    });
    await waitFor(() => expect(result.current.data).toHaveLength(1));
    expect(symbols).toHaveBeenCalledWith({ q: 'btc', limit: 50 });
    expect(result.current.data?.[0]?.id).toBe('btc-1h');
  });

  it('stays idle without a query', () => {
    const symbols = vi.spyOn(apiClient, 'getMarketSymbols');
    const { result } = renderHook(() => useSymbolSearch('   '), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
    expect(symbols).not.toHaveBeenCalled();
  });
});
