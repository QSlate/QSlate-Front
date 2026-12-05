'use client';

import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { useHydratedStore } from '@/shared/lib/store';

export const RECENT_DATASETS_STORAGE_KEY = 'qslate_recent_datasets';
/** Datasets kept in "Récents", most recent first. */
export const MAX_RECENT_DATASETS = 5;

interface RecentDatasetsState {
  /** Dataset ids by user key, most recent first. */
  readonly recent: Readonly<Record<string, readonly string[]>>;
  remember: (userKey: string, datasetId: string) => void;
}

const NONE: readonly string[] = [];

function sanitizeRecent(value: unknown): Record<string, readonly string[]> {
  if (typeof value !== 'object' || value === null) return {};
  const recent = Reflect.get(value, 'recent');
  if (typeof recent !== 'object' || recent === null) return {};
  return Object.fromEntries(
    Object.entries(recent).map(([userKey, ids]) => [
      userKey,
      Array.isArray(ids)
        ? [
            ...new Set(
              ids.filter((id): id is string => typeof id === 'string' && !!id)
            ),
          ].slice(0, MAX_RECENT_DATASETS)
        : [],
    ])
  );
}

/** Datasets the user picked lately, per user, kept on this device. */
export const useRecentDatasetsStore = create<RecentDatasetsState>()(
  persist(
    (set) => ({
      recent: {},
      remember: (userKey, datasetId) =>
        set((state) => ({
          recent: {
            ...state.recent,
            [userKey]: [
              datasetId,
              ...(state.recent[userKey] ?? NONE).filter(
                (id) => id !== datasetId
              ),
            ].slice(0, MAX_RECENT_DATASETS),
          },
        })),
    }),
    {
      name: RECENT_DATASETS_STORAGE_KEY,
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: ({ recent }) => ({ recent }),
      merge: (persisted, current) => ({
        ...current,
        recent: sanitizeRecent(persisted),
      }),
    }
  )
);

/** Recent dataset ids of a user, empty until the store is hydrated. */
export function useRecentDatasetIds(userKey: string): readonly string[] {
  return useHydratedStore(
    useRecentDatasetsStore,
    (state) => state.recent[userKey] ?? NONE,
    NONE
  );
}
