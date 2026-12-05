// @vitest-environment jsdom
import { QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { useAuthStore } from '@/entities/user';
import {
  apiClient,
  type CustomWidget,
  type Dashboard,
  type DashboardWidgetInstance,
} from '@/shared/api';
import { createTestQueryClient } from '@/shared/lib/test';

import { customKeys, useCustomWidget } from '../api/custom-widgets';
import { useDashboardStore } from '../model/dashboard-store';
import { usePlaceCustomWidget } from '../model/use-place-custom-widget';

const widget: CustomWidget = {
  id: 'indicator',
  version_id: 'v1',
  kind: 'custom',
  name: 'Amplitude',
  source: 'high-low',
  language: 'python',
  configuration: {},
  created_at: '',
  updated_at: '',
};
const dashboard: Dashboard = {
  id: 'first',
  title: 'First',
  description: '',
  tags: [],
  revision: 1,
  widgets: [],
  layout: [],
  created_at: '',
  updated_at: '',
};
const instance: DashboardWidgetInstance = {
  instance_id: 'placed',
  widget_id: widget.id,
  widget_version_id: widget.version_id,
  configuration: { formula_widget: true },
};
function setup() {
  const client = createTestQueryClient();
  function wrapper({ children }: { readonly children: ReactNode }) {
    return (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
  }
  return { client, wrapper };
}
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  useDashboardStore.setState(useDashboardStore.getInitialState());
  useAuthStore.setState({ user: null });
});

describe('private widget placement', () => {
  it('recovers a confirmed attachment after a lost response and keeps unsaved edits', async () => {
    const { client, wrapper } = setup();
    vi.spyOn(apiClient, 'getDashboards').mockResolvedValue({
      items: [dashboard],
    });
    const { result } = renderHook(usePlaceCustomWidget, { wrapper });
    vi.spyOn(apiClient, 'getDashboard')
      .mockResolvedValueOnce(dashboard)
      .mockResolvedValue({ ...dashboard, widgets: [instance] });
    const attach = vi
      .spyOn(apiClient, 'addDashboardWidget')
      .mockRejectedValueOnce(new Error('Connection lost'));
    const store = useDashboardStore.getState();
    store.saveLayout(dashboard.id, []);
    store.startEditing([]);
    const tradeCard = { i: 'trades', x: 0, y: 0, w: 12, h: 5 } as const;
    store.updateDraft([tradeCard]);
    await act(async () => {
      await expect(result.current(widget)).rejects.toThrow('Connection lost');
    });
    await act(async () => {
      await result.current(widget);
    });
    expect(attach).toHaveBeenCalledTimes(1);
    const saved = useDashboardStore.getState();
    expect(saved.layouts[dashboard.id]?.map((item) => item.i)).toEqual([
      'custom:indicator',
    ]);
    expect(saved.editBase?.map((item) => item.i)).toEqual(['custom:indicator']);
    expect(saved.draft?.map((item) => item.i)).toEqual([
      'trades',
      'custom:indicator',
    ]);
    expect(
      client.getQueryData<Dashboard>(
        customKeys.dashboard(undefined, dashboard.id)
      )?.widgets
    ).toEqual([instance]);
  });

  it('does not expose a cached definition after switching accounts', () => {
    const { client, wrapper } = setup();
    const user = {
      id: 1,
      username: 'first',
      email: 'a@example.test',
      created_at: '',
      display_name: 'First',
      email_verified: true,
    };
    useAuthStore.setState({ user });
    client.setQueryData(customKeys.widget(user.id, widget.id), widget);
    vi.spyOn(apiClient, 'getCustomWidget').mockImplementation(
      () => new Promise(() => {})
    );
    const { result } = renderHook(() => useCustomWidget(widget.id), {
      wrapper,
    });
    expect(result.current.data?.source).toBe(widget.source);
    act(() => useAuthStore.setState({ user: { ...user, id: 2 } }));
    expect(result.current.data).toBeUndefined();
  });
});
