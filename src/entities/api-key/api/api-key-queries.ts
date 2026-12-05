'use client';

import { useQuery } from '@tanstack/react-query';

import { apiClient, type APIKeyDto } from '@/shared/api';

export const apiKeyKeys = {
  all: ['api-keys'] as const,
  list: () => [...apiKeyKeys.all, 'list'] as const,
};

/** Runner API keys of the signed-in user (revoked ones included). */
export function useApiKeys() {
  return useQuery({
    queryKey: apiKeyKeys.list(),
    queryFn: async (): Promise<readonly APIKeyDto[]> => {
      const page = await apiClient.getApiKeys();
      return page.items ?? [];
    },
  });
}
