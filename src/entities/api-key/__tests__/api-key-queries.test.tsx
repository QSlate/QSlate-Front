// @vitest-environment jsdom
import { QueryClientProvider } from '@tanstack/react-query';
import { cleanup, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { apiClient, ApiError } from '@/shared/api';
import { createTestQueryClient } from '@/shared/lib/test';

import { apiKeyKeys, useApiKeys } from '..';

function wrapper({ children }: { readonly children: ReactNode }) {
  return (
    <QueryClientProvider client={createTestQueryClient()}>
      {children}
    </QueryClientProvider>
  );
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('api key queries', () => {
  it('builds hierarchical query keys', () => {
    expect(apiKeyKeys.list()).toEqual(['api-keys', 'list']);
  });

  it('lists the keys of the signed-in user', async () => {
    const items = [
      {
        id: 'k1',
        name: 'CI',
        scopes: ['runner:heartbeat'],
        created_at: '2026-12-01T00:00:00Z',
        expires_at: '2027-03-01T00:00:00Z',
      },
    ];
    vi.spyOn(apiClient, 'getApiKeys').mockResolvedValueOnce({ items });

    const { result } = renderHook(() => useApiKeys(), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual(items);
  });

  it('surfaces gateway errors', async () => {
    vi.spyOn(apiClient, 'getApiKeys').mockRejectedValueOnce(
      new ApiError(500, 'internal', 'boom')
    );

    const { result } = renderHook(() => useApiKeys(), { wrapper });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error).toBeInstanceOf(ApiError);
  });
});
