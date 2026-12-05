'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useAuthStore } from '@/entities/user';
import { apiClient, ApiError, type DashboardSummary } from '@/shared/api';

import type { DashboardLayout } from '../model/dashboard-layout';
import { customKeys, syncFormulaMembership } from './custom-widgets';

const DASHBOARD_LIST_LIMIT = 50;
export const DEFAULT_DASHBOARD_TITLE = 'Mon dashboard';

export const dashboardKeys = {
  all: ['dashboards'] as const,
  list: (owner: number | undefined) =>
    [...dashboardKeys.all, 'list', owner] as const,
};

/** The user's dashboards (tabs), oldest first. */
export function useDashboards() {
  const owner = useAuthStore((state) => state.user?.id);
  return useQuery({
    queryKey: dashboardKeys.list(owner),
    queryFn: async (): Promise<readonly DashboardSummary[]> => {
      const page = await apiClient.getDashboards({
        limit: DASHBOARD_LIST_LIMIT,
      });
      return page.items ?? [];
    },
  });
}

/** Raised when the dashboard changed elsewhere since it was loaded. */
export class DashboardConflictError extends Error {
  constructor() {
    super('Dashboard modified elsewhere');
    this.name = 'DashboardConflictError';
  }
}

/**
 * Saves the grid on the server: PUT /dashboards/{id}/layout with the
 * revision known when editing started, so a concurrent change answers 409.
 * Server-side widget instances keep their rectangles.
 */
export async function saveDashboardLayout(
  dashboard: DashboardSummary,
  changes?: { before: DashboardLayout; after: DashboardLayout }
): Promise<DashboardSummary> {
  const current = await apiClient.getDashboard(dashboard.id);
  try {
    const saved = await apiClient.updateDashboardLayout(dashboard.id, {
      revision: dashboard.revision,
      items: current.layout ?? [],
    });
    if (changes)
      await syncFormulaMembership(current, changes.before, changes.after);
    return saved;
  } catch (error) {
    if (error instanceof ApiError && error.statusCode === 409) {
      throw new DashboardConflictError();
    }
    throw error;
  }
}

/** Create, rename, duplicate, delete and save, refreshing the tab list. */
export function useDashboardActions() {
  const owner = useAuthStore((state) => state.user?.id);
  const queryClient = useQueryClient();
  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: dashboardKeys.list(owner) });
  const create = useMutation({
    mutationFn: (title: string) => apiClient.createDashboard({ title }),
    onSettled: refresh,
  });
  const rename = useMutation({
    mutationFn: ({
      id,
      title,
    }: {
      readonly id: string;
      readonly title: string;
    }) => apiClient.updateDashboard(id, { title }),
    onSettled: refresh,
  });
  const duplicate = useMutation({
    mutationFn: (id: string) => apiClient.duplicateDashboard(id),
    onSettled: refresh,
  });
  const remove = useMutation({
    mutationFn: (id: string) => apiClient.deleteDashboard(id),
    onSettled: refresh,
  });
  const save = useMutation({
    mutationFn: async ({
      dashboard,
      before,
      after,
    }: {
      dashboard: DashboardSummary | null;
      before: DashboardLayout;
      after: DashboardLayout;
    }): Promise<DashboardSummary> => {
      if (dashboard) return saveDashboardLayout(dashboard, { before, after });
      const created = await apiClient.createDashboard({
        title: DEFAULT_DASHBOARD_TITLE,
      });
      // Make retries target this dashboard even if attaching a catalogue item fails.
      queryClient.setQueryData<readonly DashboardSummary[]>(
        dashboardKeys.list(owner),
        (items) => [...(items ?? []), created]
      );
      await syncFormulaMembership(created, [], after);
      return created;
    },
    onSettled: async () => {
      await Promise.all([
        refresh(),
        queryClient.invalidateQueries({
          queryKey: customKeys.instances(owner),
        }),
      ]);
    },
  });
  return { create, rename, duplicate, remove, save };
}
