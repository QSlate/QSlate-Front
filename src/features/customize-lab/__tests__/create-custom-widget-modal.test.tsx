// @vitest-environment jsdom
import { QueryClientProvider } from '@tanstack/react-query';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { apiClient, ApiError, type CustomWidget } from '@/shared/api';
import { createTestQueryClient } from '@/shared/lib/test';

import { CreateCustomWidgetModal } from '../CreateCustomWidgetModal';

const dataset = {
  id: 'prices',
  versionId: 'v1',
  name: 'Prices',
  symbol: 'BTC/USDT',
  source: 'public',
  resolution: '1d',
};
vi.mock('@/entities/dataset', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/entities/dataset')>()),
  useRunDatasets: () => ({
    data: [dataset, { ...dataset, id: 'equity', symbol: 'AAPL' }],
  }),
}));
vi.mock('../model/use-formula-data', () => ({
  useFormulaData: () => ({
    bars: [{ time: 42, open: 2, high: 4, low: 1, close: 3, volume: 5 }],
  }),
}));
vi.mock('next/dynamic', () => ({
  default:
    () =>
    ({
      value,
      onChange,
    }: {
      value: string;
      onChange: (source: string) => void;
    }) => (
      <textarea
        aria-label="Formule Python"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    ),
}));
const widget: CustomWidget = {
  id: 'w',
  version_id: 'v1',
  name: 'Range',
  language: 'python',
  source: 'high - low',
  kind: 'custom',
  configuration: {},
  created_at: '',
  updated_at: '',
};

beforeEach(() => {
  Object.defineProperties(HTMLDialogElement.prototype, {
    showModal: {
      configurable: true,
      value(this: HTMLDialogElement) {
        this.open = true;
        // Like browsers, focus the first focusable element of the dialog.
        this.querySelector<HTMLElement>('button, input, textarea')?.focus();
      },
    },
    close: {
      configurable: true,
      value(this: HTMLDialogElement) {
        this.open = false;
      },
    },
  });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function mount(onPlace = vi.fn().mockResolvedValue(undefined)) {
  const onClose = vi.fn();
  render(
    <QueryClientProvider client={createTestQueryClient()}>
      <CreateCustomWidgetModal onPlace={onPlace} onClose={onClose} />
    </QueryClientProvider>
  );
  return { onClose, onPlace };
}

describe('CreateCustomWidgetModal', () => {
  it('shows a neutral note when the preview controller is down and archives each temporary version', async () => {
    vi.spyOn(apiClient, 'createCustomWidget').mockResolvedValue(widget);
    const dispatch = vi
      .spyOn(apiClient, 'previewCustomWidget')
      .mockRejectedValue(new ApiError(503, 'preview_unavailable', 'offline'));
    const archive = vi
      .spyOn(apiClient, 'deleteCustomWidget')
      .mockResolvedValue();
    mount();
    const editor = screen.getByLabelText(
      'Formule Python'
    ) as HTMLTextAreaElement;
    expect(editor.value).toBe('');
    expect(
      (
        screen.getByRole('button', {
          name: 'Tester la formule',
        }) as HTMLButtonElement
      ).disabled
    ).toBe(true);
    expect(screen.getByRole('img').getAttribute('aria-label')).toContain(
      'Cours de clôture'
    );
    expect(screen.queryByRole('alert')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Variation (%)' }));
    expect(editor.value).toBe('(close - open) / open * 100');
    fireEvent.click(screen.getByRole('button', { name: 'Tester la formule' }));
    await screen.findByText('Calcul serveur indisponible pour le moment.');
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText(/Sandbox|échoué/u)).toBeNull();
    expect(dispatch).toHaveBeenCalledWith('w', 'prices');
    expect(screen.getByRole('img').getAttribute('aria-label')).toContain(
      'minimum 50'
    );
    fireEvent.change(screen.getByLabelText('Formule Python'), {
      target: { value: 'high-low' },
    });
    expect(screen.getByRole('img').getAttribute('aria-label')).toContain(
      'Cours de clôture'
    );
    fireEvent.click(screen.getByRole('button', { name: 'Tester la formule' }));
    await waitFor(() => expect(archive).toHaveBeenCalledTimes(2));
    expect(screen.getByRole('img').getAttribute('aria-label')).toContain(
      'minimum 3'
    );
  });
  it('focuses the name field when the modal opens', () => {
    mount();
    expect(document.activeElement).toBe(
      screen.getByRole('textbox', { name: /Nom du widget/u })
    );
  });
  it('previews dataset choices on hover and commits the active option with Enter', () => {
    mount();
    const trigger = screen.getByRole('combobox', {
      name: 'Jeu de données de l’aperçu',
    });
    fireEvent.click(trigger);
    const equity = screen.getByRole('option', { name: /AAPL/ });
    fireEvent.pointerMove(equity, { pointerType: 'mouse' });
    expect(trigger.getAttribute('aria-activedescendant')).toBe(equity.id);
    expect(equity.getAttribute('aria-selected')).toBe('false');
    fireEvent.keyDown(trigger, { key: 'Enter' });
    expect(trigger.textContent).toContain('AAPL');
    expect(screen.queryByRole('listbox')).toBeNull();
    fireEvent.keyDown(trigger, { key: 'Home' });
    fireEvent.keyDown(trigger, { key: 'Escape' });
    expect(trigger.textContent).toContain('AAPL');
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(screen.getByRole('dialog')).toBeDefined();
  });
  it('reports a sandbox error other than an unavailable controller', async () => {
    vi.spyOn(apiClient, 'createCustomWidget').mockResolvedValue(widget);
    vi.spyOn(apiClient, 'previewCustomWidget').mockRejectedValue(
      new ApiError(500, 'internal', 'boom')
    );
    vi.spyOn(apiClient, 'deleteCustomWidget').mockResolvedValue();
    mount();
    fireEvent.click(screen.getByRole('button', { name: 'Amplitude' }));
    fireEvent.click(screen.getByRole('button', { name: 'Tester la formule' }));
    await screen.findByText('L’envoi au sandbox a échoué.');
  });
  it('validates required fields, locks saving and retries only placement after a partial save', async () => {
    const create = vi
      .spyOn(apiClient, 'createCustomWidget')
      .mockResolvedValue(widget);
    let rejectPlacement!: (reason: Error) => void;
    const onPlace = vi
      .fn()
      .mockImplementationOnce(
        () =>
          new Promise((_, reject) => {
            rejectPlacement = reject;
          })
      )
      .mockResolvedValue(undefined);
    const { onClose } = mount(onPlace);
    const save = screen.getByRole('button', {
      name: 'Enregistrer le widget',
    }) as HTMLButtonElement;
    expect(save.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText('Nom du widget'), {
      target: { value: 'Range' },
    });
    expect(save.disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Amplitude' }));
    fireEvent.click(screen.getByRole('button', { name: 'Marché' }));
    fireEvent.click(save);
    await waitFor(() => expect(onPlace).toHaveBeenCalledTimes(1));
    expect(save.disabled).toBe(true);
    rejectPlacement(new Error('dashboard unavailable'));
    await screen.findByRole('alert');
    fireEvent.click(
      screen.getByRole('button', { name: 'Ajouter au dashboard' })
    );
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    expect(create).toHaveBeenCalledTimes(1);
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        source: 'high - low',
        configuration: expect.objectContaining({ category: 'market' }),
      })
    );
    expect(onPlace).toHaveBeenCalledTimes(2);
  });
});
