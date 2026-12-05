// @vitest-environment jsdom
import { QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import {
  afterAll,
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import { customWidgetType } from '@/entities/widget';
import {
  apiClient,
  ApiError,
  type Dashboard,
  type InstalledWidget,
} from '@/shared/api';
import { createTestQueryClient } from '@/shared/lib/test';

import { deleteCustomWidgetEverywhere } from '../api/delete-custom-widget';
import { addDashboardWidget } from '../model/dashboard-layout';
import { useDashboardStore } from '../model/dashboard-store';
import { DeleteCustomWidgetDialog } from '../ui/delete-custom-widget-dialog';

const WIDGET: InstalledWidget = {
  id: 'w1',
  version_id: 'v1',
  kind: 'custom',
  name: 'Amplitude',
  language: 'python',
  created_at: '',
  updated_at: '',
};

function dashboard(
  id: string,
  widgets: readonly [instance: string, widget: string][]
): Dashboard {
  return {
    id,
    title: id,
    description: '',
    tags: [],
    revision: 1,
    created_at: '',
    updated_at: '',
    widgets: widgets.map(([instance_id, widget_id]) => ({
      instance_id,
      widget_id,
      widget_version_id: 'v1',
      configuration: { formula_widget: true },
    })),
    layout: [],
  };
}

const DASHBOARDS: Record<string, Dashboard> = {
  a: dashboard('a', [
    ['i1', 'w1'],
    ['i2', 'other'],
  ]),
  b: dashboard('b', [['i3', 'w1']]),
};

// jsdom does not implement modal dialogs.
const DIALOG_METHODS = {
  showModal(this: HTMLDialogElement) {
    this.open = true;
  },
  close(this: HTMLDialogElement) {
    this.open = false;
  },
};
const originals = Object.keys(DIALOG_METHODS).map(
  (name) =>
    [
      name,
      Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype, name),
    ] as const
);

function mockDashboards() {
  vi.spyOn(apiClient, 'getDashboards')
    .mockResolvedValueOnce({
      items: [DASHBOARDS.a!],
      next_cursor: 'next',
    })
    .mockResolvedValueOnce({ items: [DASHBOARDS.b!] });
  vi.spyOn(apiClient, 'getDashboard').mockImplementation((id: string) =>
    Promise.resolve(DASHBOARDS[id]!)
  );
}

beforeEach(() => {
  for (const [name, value] of Object.entries(DIALOG_METHODS))
    Object.defineProperty(HTMLDialogElement.prototype, name, {
      configurable: true,
      value,
    });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

afterAll(() => {
  for (const [name, descriptor] of originals) {
    if (descriptor)
      Object.defineProperty(HTMLDialogElement.prototype, name, descriptor);
    else Reflect.deleteProperty(HTMLDialogElement.prototype, name);
  }
});

describe('deleteCustomWidgetEverywhere', () => {
  it('detaches the widget from every dashboard, then deletes it', async () => {
    mockDashboards();
    const calls: string[] = [];
    vi.spyOn(apiClient, 'removeDashboardWidget').mockImplementation(
      (dashboardId, instanceId) => {
        calls.push(`detach ${dashboardId}/${instanceId}`);
        return Promise.resolve();
      }
    );
    vi.spyOn(apiClient, 'deleteCustomWidget').mockImplementation((id) => {
      calls.push(`delete ${id}`);
      return Promise.resolve();
    });

    await deleteCustomWidgetEverywhere('w1');

    expect(apiClient.getDashboards).toHaveBeenLastCalledWith({
      limit: 50,
      cursor: 'next',
    });
    expect(calls).toEqual(['detach a/i1', 'detach b/i3', 'delete w1']);
  });

  it('treats an already deleted widget as done', async () => {
    vi.spyOn(apiClient, 'getDashboards').mockResolvedValue({ items: [] });
    vi.spyOn(apiClient, 'deleteCustomWidget').mockRejectedValue(
      new ApiError(404, 'not_found', 'gone')
    );
    await expect(deleteCustomWidgetEverywhere('w1')).resolves.toBeUndefined();
  });

  it('keeps the definition when a dashboard cannot be updated', async () => {
    mockDashboards();
    vi.spyOn(apiClient, 'removeDashboardWidget').mockRejectedValue(
      new ApiError(500, 'internal', 'boom')
    );
    const remove = vi.spyOn(apiClient, 'deleteCustomWidget');
    await expect(deleteCustomWidgetEverywhere('w1')).rejects.toThrow('boom');
    expect(remove).not.toHaveBeenCalled();
  });
});

function renderDialog() {
  const client = createTestQueryClient();
  const invalidate = vi.spyOn(client, 'invalidateQueries');
  const onDeleted = vi.fn();
  const onClose = vi.fn();
  render(
    <QueryClientProvider client={client}>
      <DeleteCustomWidgetDialog
        widget={WIDGET}
        onDeleted={onDeleted}
        onClose={onClose}
      />
    </QueryClientProvider>
  );
  return { invalidate, onDeleted, onClose };
}

describe('DeleteCustomWidgetDialog', () => {
  it('says the widget leaves every dashboard and the indicators', () => {
    renderDialog();
    expect(
      screen.getByRole('dialog', { name: 'Supprimer ce widget ?' }).textContent
    ).toContain(
      '« Amplitude » sera retiré de tous tes dashboards et des indicateurs'
    );
  });

  it('deletes nothing when cancelled', () => {
    const remove = vi.spyOn(apiClient, 'deleteCustomWidget');
    const { onClose, onDeleted } = renderDialog();
    fireEvent.click(screen.getByRole('button', { name: 'Annuler' }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onDeleted).not.toHaveBeenCalled();
    expect(remove).not.toHaveBeenCalled();
  });

  it('deletes on confirm, forgets it locally and refreshes the lists', async () => {
    useDashboardStore
      .getState()
      .saveLayout('a', addDashboardWidget([], customWidgetType('w1')));
    vi.spyOn(apiClient, 'getDashboards').mockResolvedValue({ items: [] });
    const remove = vi
      .spyOn(apiClient, 'deleteCustomWidget')
      .mockResolvedValue();
    const { invalidate, onDeleted } = renderDialog();
    fireEvent.click(screen.getByRole('button', { name: 'Supprimer' }));

    await vi.waitFor(() => expect(onDeleted).toHaveBeenCalledWith(WIDGET));
    expect(remove).toHaveBeenCalledWith('w1');
    expect(useDashboardStore.getState().layouts.a).toEqual([]);
    const refreshed = invalidate.mock.calls.map(
      ([filters]) => filters?.queryKey?.[0]
    );
    expect(refreshed).toEqual(
      expect.arrayContaining([
        'custom-widgets',
        'dashboard-instances',
        'dashboards',
      ])
    );
  });

  it('shows an error and stays open when the deletion fails', async () => {
    vi.spyOn(apiClient, 'getDashboards').mockRejectedValue(
      new ApiError(503, 'unavailable', 'down')
    );
    const { onDeleted, onClose } = renderDialog();
    fireEvent.click(screen.getByRole('button', { name: 'Supprimer' }));

    expect((await screen.findByRole('alert')).textContent).toBe(
      'Impossible de supprimer le widget. Vérifie ta connexion puis réessaie.'
    );
    expect(onDeleted).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });
});
