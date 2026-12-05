'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';

import { useAuthStore } from '@/entities/user';
import { customWidgetType } from '@/entities/widget';
import { apiClient, ApiError } from '@/shared/api';

import { useDashboardStore } from '../model/dashboard-store';
import { customKeys } from './custom-widgets';
import { dashboardKeys } from './dashboard-queries';

const DASHBOARD_PAGE_LIMIT = 50;

async function dashboardIds(): Promise<readonly string[]> {
  const ids: string[] = [];
  let cursor: string | undefined;
  do {
    const page = await apiClient.getDashboards({
      limit: DASHBOARD_PAGE_LIMIT,
      ...(cursor ? { cursor } : {}),
    });
    ids.push(...(page.items ?? []).map((dashboard) => dashboard.id));
    cursor = page.next_cursor;
  } while (cursor);
  return ids;
}

/**
 * Removes a custom widget from every dashboard, then deletes its definition.
 * Workspace keeps instances of a deleted definition, so they go first: a
 * failure leaves the widget in "Mes widgets" and a retry finishes the job.
 */
export async function deleteCustomWidgetEverywhere(
  widgetId: string
): Promise<void> {
  for (const id of await dashboardIds()) {
    const dashboard = await apiClient.getDashboard(id);
    for (const instance of dashboard.widgets) {
      if (instance.widget_id === widgetId)
        await apiClient.removeDashboardWidget(id, instance.instance_id);
    }
  }
  try {
    await apiClient.deleteCustomWidget(widgetId);
  } catch (error) {
    if (!(error instanceof ApiError && error.statusCode === 404)) throw error;
  }
}

/**
 * Deletes a custom widget, drops it from the layouts kept on this device and
 * from the edit session, then refreshes "Mes widgets" and the dashboards.
 */
export function useDeleteCustomWidget() {
  const owner = useAuthStore((state) => state.user?.id);
  const dropWidget = useDashboardStore((state) => state.dropWidget);
  const cache = useQueryClient();
  return useMutation({
    mutationFn: deleteCustomWidgetEverywhere,
    // The cached definition stays: cards and indicator layers still showing
    // it would refetch a removed query and get a 404 before they unmount.
    onSuccess: (_, widgetId) => {
      // A saved layout still naming it would render its card on next load.
      dropWidget(customWidgetType(widgetId));
      return Promise.all([
        cache.invalidateQueries({ queryKey: customKeys.list(owner) }),
        cache.invalidateQueries({ queryKey: customKeys.instances(owner) }),
        // Removing an instance bumps the revision an open edit session saves with.
        cache.invalidateQueries({ queryKey: dashboardKeys.list(owner) }),
      ]);
    },
  });
}
