'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';

import { apiKeyKeys, type RunnerScope } from '@/entities/api-key';
import { apiClient, type NewAPIKeyDto } from '@/shared/api';

export interface CreateApiKeyInput {
  readonly name: string;
  readonly expiresInDays: number;
  readonly scopes: readonly RunnerScope[];
}

/** POST /users/me/api-keys, then refreshes the key list. */
export function useCreateApiKey() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      name,
      expiresInDays,
      scopes,
    }: CreateApiKeyInput): Promise<NewAPIKeyDto> =>
      apiClient.createApiKey({
        name,
        expires_in_days: expiresInDays,
        scopes: [...scopes],
      }),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: apiKeyKeys.all }),
  });
}

/** DELETE /users/me/api-keys/{id}, then refreshes the key list. */
export function useRevokeApiKey() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (keyId: string): Promise<void> => apiClient.revokeApiKey(keyId),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: apiKeyKeys.all }),
  });
}
