// @vitest-environment jsdom
import { QueryClientProvider } from '@tanstack/react-query';
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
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
import { useIndicatorStore } from '@/features/chart-indicators';
import {
  addDashboardWidget,
  useDashboardStore,
} from '@/features/customize-lab';
import { useLabStore } from '@/features/lab-state';
import { apiClient } from '@/shared/api';
import { createTestQueryClient } from '@/shared/lib/test';

import type { WidgetComponents } from '../model/types';
import { CustomizeDashboardButton, LabDashboard } from '../ui/lab-dashboard';

vi.mock('../ui/dashboard-grid-lazy', () => ({
  DashboardGridLazy: () => null,
}));

function Empty() {
  return null;
}

const COMPONENTS: WidgetComponents = {
  'net-return': Empty,
  'max-drawdown': Empty,
  sharpe: Empty,
  'win-rate': Empty,
  'capital-chart': Empty,
  'price-chart': Empty,
  replay: Empty,
  drawdowns: Empty,
  'monthly-returns': Empty,
  'trade-distribution': Empty,
  trades: Empty,
  'formula-editor': Empty,
};

const originalShowModal = Object.getOwnPropertyDescriptor(
  HTMLDialogElement.prototype,
  'showModal'
);
const originalClose = Object.getOwnPropertyDescriptor(
  HTMLDialogElement.prototype,
  'close'
);

function renderLab() {
  return render(
    <QueryClientProvider client={createTestQueryClient()}>
      <CustomizeDashboardButton />
      <LabDashboard components={COMPONENTS} />
    </QueryClientProvider>
  );
}

const toolbar = () =>
  screen.queryByRole('toolbar', { name: 'Mode personnalisation' });
const toggle = () => screen.getByRole('button', { name: 'Personnaliser' });

beforeEach(() => {
  Object.defineProperties(HTMLDialogElement.prototype, {
    showModal: {
      configurable: true,
      value(this: HTMLDialogElement) {
        this.open = true;
      },
    },
    close: {
      configurable: true,
      value(this: HTMLDialogElement) {
        this.open = false;
      },
    },
  });
  useDashboardStore.setState({
    layouts: {},
    activeId: null,
    draft: null,
    catalogOpen: false,
  });
  vi.spyOn(apiClient, 'getDashboards').mockResolvedValue({ items: [] });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

afterAll(() => {
  for (const [name, descriptor] of [
    ['showModal', originalShowModal],
    ['close', originalClose],
  ] as const) {
    if (descriptor)
      Object.defineProperty(HTMLDialogElement.prototype, name, descriptor);
    else Reflect.deleteProperty(HTMLDialogElement.prototype, name);
  }
});

describe('LabDashboard edit mode', () => {
  it('toggles edit mode from the header button', () => {
    renderLab();
    fireEvent.click(toggle());
    expect(toolbar()).not.toBeNull();
    expect(toggle().getAttribute('aria-pressed')).toBe('true');

    fireEvent.click(toggle());
    expect(toolbar()).toBeNull();
    expect(toggle().getAttribute('aria-pressed')).toBe('false');
  });

  it('describes the customization button with a tooltip', () => {
    renderLab();
    fireEvent.focus(toggle());
    expect(screen.getByRole('tooltip').textContent).toBe(
      'Personnaliser le dashboard'
    );
  });

  it('asks before discarding unsaved changes', () => {
    renderLab();
    fireEvent.click(toggle());
    act(() => useDashboardStore.getState().updateDraft([]));

    fireEvent.click(toggle());
    expect(toolbar()).not.toBeNull();
    fireEvent.click(
      screen.getAllByRole('button', { name: 'Quitter sans enregistrer' })[0]!
    );
    expect(toolbar()).toBeNull();
  });

  it('leaves edit mode on Escape', () => {
    renderLab();
    fireEvent.click(toggle());
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(toolbar()).toBeNull();
  });

  it('asks on Escape before discarding unsaved changes', () => {
    renderLab();
    fireEvent.click(toggle());
    act(() => useDashboardStore.getState().updateDraft([]));
    const escape = new KeyboardEvent('keydown', {
      key: 'Escape',
      cancelable: true,
    });
    act(() => {
      document.dispatchEvent(escape);
    });

    // The default action would cancel the confirmation that just opened.
    expect(escape.defaultPrevented).toBe(true);
    expect(
      screen.getByRole('dialog', { name: 'Quitter la personnalisation ?' })
    ).toBeDefined();
    expect(toolbar()).not.toBeNull();
  });

  it('ignores Escape while the widget catalog is open', () => {
    renderLab();
    fireEvent.click(toggle());
    act(() => useDashboardStore.getState().setCatalogOpen(true));
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(useDashboardStore.getState().draft).not.toBeNull();
  });

  it('leaves edit mode when the dashboard unmounts', () => {
    const { unmount } = renderLab();
    fireEvent.click(toggle());
    unmount();
    expect(useDashboardStore.getState().draft).toBeNull();
  });
});

describe('LabDashboard custom widget deletion', () => {
  it('deletes a custom widget from the catalog and clears it everywhere', async () => {
    vi.spyOn(apiClient, 'getCustomWidgets').mockResolvedValue({
      items: [
        {
          id: 'w1',
          version_id: 'v1',
          kind: 'custom',
          name: 'Amplitude',
          language: 'python',
          created_at: '',
          updated_at: '',
        },
      ],
    });
    const remove = vi
      .spyOn(apiClient, 'deleteCustomWidget')
      .mockResolvedValue();
    useIndicatorStore.getState().reset();
    useIndicatorStore.getState().addFormula('w1', 'Amplitude');
    renderLab();
    fireEvent.click(toggle());
    act(() =>
      useDashboardStore
        .getState()
        .updateDraft(addDashboardWidget([], customWidgetType('w1')))
    );
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter un widget' }));

    fireEvent.click(
      await screen.findByRole('button', { name: 'Supprimer Amplitude' })
    );
    fireEvent.click(screen.getByRole('button', { name: 'Supprimer' }));

    await waitFor(() =>
      expect(useLabStore.getState().toast?.message).toBe(
        '« Amplitude » supprimé'
      )
    );
    expect(remove).toHaveBeenCalledWith('w1');
    expect(useDashboardStore.getState().draft).toEqual([]);
    expect(useIndicatorStore.getState().indicators).toEqual([]);
    expect(
      screen.queryByRole('dialog', { name: 'Supprimer ce widget ?' })
    ).toBeNull();
  });
});
