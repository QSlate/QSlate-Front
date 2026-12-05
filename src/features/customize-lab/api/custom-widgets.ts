'use client';

import { skipToken, useQuery } from '@tanstack/react-query';

import { useAuthStore } from '@/entities/user';
import {
  customWidgetType,
  isCustomWidgetType,
  widgetIdOf,
} from '@/entities/widget';
import {
  apiClient,
  type CustomWidget,
  type Dashboard,
  type DashboardWidgetInstance,
  type InstalledWidget,
} from '@/shared/api';

import {
  addDashboardWidget,
  type DashboardLayout,
} from '../model/dashboard-layout';

export const customKeys = {
  list: (owner: number | undefined) => ['custom-widgets', owner] as const,
  widget: (owner: number | undefined, id: string) =>
    ['custom-widget', owner, id] as const,
  instances: (owner: number | undefined) =>
    ['dashboard-instances', owner] as const,
  dashboard: (owner: number | undefined, id: string | undefined) =>
    [...customKeys.instances(owner), id] as const,
};

export function useCustomWidgets(enabled: boolean) {
  const owner = useAuthStore((state) => state.user?.id);
  return useQuery({
    queryKey: customKeys.list(owner),
    enabled,
    queryFn: async () => {
      const widgets: InstalledWidget[] = [];
      let cursor: string | undefined;
      do {
        const page = await apiClient.getCustomWidgets(cursor ? { cursor } : {});
        widgets.push(...page.items);
        cursor = page.next_cursor;
      } while (cursor);
      return widgets;
    },
  });
}

export function useCustomWidget(id: string) {
  const owner = useAuthStore((state) => state.user?.id);
  return useQuery({
    queryKey: customKeys.widget(owner, id),
    queryFn: () => apiClient.getCustomWidget(id),
  });
}

export function useDashboardInstances(id: string | undefined) {
  const owner = useAuthStore((state) => state.user?.id);
  return useQuery({
    queryKey: customKeys.dashboard(owner, id),
    queryFn: id ? () => apiClient.getDashboard(id) : skipToken,
  });
}

export function formulaInstances(dashboard: Dashboard) {
  return dashboard.widgets.filter(
    (widget) => widget.configuration?.formula_widget === true
  );
}

/** Stored rectangles are local; dashboard membership comes from Workspace. */
export function withFormulaInstances(
  layout: DashboardLayout,
  dashboard: Dashboard
): DashboardLayout {
  const types = new Set(
    formulaInstances(dashboard).map((widget) =>
      customWidgetType(widget.widget_id)
    )
  );
  let next: DashboardLayout = layout.filter(
    (item) => !isCustomWidgetType(item.i) || types.has(item.i)
  );
  for (const type of types) next = addDashboardWidget(next, type);
  return next;
}

export async function attachFormula(
  dashboardId: string,
  widget: CustomWidget
): Promise<DashboardWidgetInstance> {
  return apiClient.addDashboardWidget(dashboardId, {
    widget_id: widget.id,
    widget_version_id: widget.version_id,
    configuration: { formula_widget: true, name: widget.name },
  });
}

/** Apply only changes made in this edit session. A retry reads actual membership first. */
export async function syncFormulaMembership(
  dashboard: Dashboard,
  before: DashboardLayout,
  after: DashboardLayout
) {
  const previous = new Set(
    before.map((item) => item.i).filter(isCustomWidgetType)
  );
  const desired = new Set(
    after.map((item) => item.i).filter(isCustomWidgetType)
  );
  const instances = formulaInstances(dashboard);
  for (const instance of instances) {
    const type = customWidgetType(instance.widget_id);
    if (previous.has(type) && !desired.has(type))
      await apiClient.removeDashboardWidget(dashboard.id, instance.instance_id);
  }
  for (const type of desired) {
    if (
      previous.has(type) ||
      instances.some((widget) => customWidgetType(widget.widget_id) === type)
    )
      continue;
    await attachFormula(
      dashboard.id,
      await apiClient.getCustomWidget(widgetIdOf(type))
    );
  }
}
