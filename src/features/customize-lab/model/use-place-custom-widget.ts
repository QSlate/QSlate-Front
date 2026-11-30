'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useRef } from 'react';

import { useAuthStore } from '@/entities/user';
import { customWidgetType } from '@/entities/widget';
import {
  apiClient,
  type CustomWidget,
  type DashboardSummary,
} from '@/shared/api';

import {
  attachFormula,
  customKeys,
  formulaInstances,
} from '../api/custom-widgets';
import {
  dashboardKeys,
  DEFAULT_DASHBOARD_TITLE,
  useDashboards,
} from '../api/dashboard-queries';
import {
  layoutFor,
  LOCAL_DASHBOARD_KEY,
  useDashboardStore,
} from './dashboard-store';

/** Keep retries on the original dashboard, including after an ambiguous attachment response. */
export function usePlaceCustomWidget() {
  const owner = useAuthStore((state) => state.user?.id);
  const cache = useQueryClient();
  const dashboards = useDashboards();
  const target = useRef<{ widgetId: string; dashboardId: string } | null>(null);
  return async (widget: CustomWidget) => {
    const listKey = dashboardKeys.list(owner);
    let id =
      target.current?.widgetId === widget.id
        ? target.current.dashboardId
        : undefined;
    if (!id) {
      const { data: items } = await dashboards.refetch({ throwOnError: true });
      const store = useDashboardStore.getState();
      id =
        items?.find((item) => item.id === store.activeId)?.id ?? items?.[0]?.id;
      if (!id) {
        const created = await apiClient.createDashboard({
          title: DEFAULT_DASHBOARD_TITLE,
        });
        id = created.id;
        cache.setQueryData<readonly DashboardSummary[]>(listKey, (list) => [
          ...(list ?? []),
          created,
        ]);
        store.saveLayout(id, layoutFor(store.layouts, LOCAL_DASHBOARD_KEY));
      }
      target.current = { widgetId: widget.id, dashboardId: id };
    }
    const dashboard = await apiClient.getDashboard(id);
    const exists = formulaInstances(dashboard).some(
      (instance) =>
        instance.widget_id === widget.id &&
        instance.widget_version_id === widget.version_id
    );
    const instance = exists ? null : await attachFormula(id, widget);
    cache.setQueryData(
      customKeys.dashboard(owner, id),
      instance
        ? { ...dashboard, widgets: [...dashboard.widgets, instance] }
        : dashboard
    );
    // Refresh from Workspace to get the assigned rectangle and the new revision.
    await Promise.all([
      cache.invalidateQueries({ queryKey: customKeys.dashboard(owner, id) }),
      cache.invalidateQueries({ queryKey: listKey }),
    ]);
    const store = useDashboardStore.getState();
    const items = cache.getQueryData<readonly DashboardSummary[]>(listKey);
    const shownId =
      items?.find((item) => item.id === store.activeId)?.id ?? items?.[0]?.id;
    store.placeWidget(id, customWidgetType(widget.id), shownId === id);
  };
}
