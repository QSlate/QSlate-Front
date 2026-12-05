// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import type { ChangeEvent } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { type BacktestResult, EMPTY_METRICS } from '@/entities/backtest';
import { useLabStore } from '@/features/lab-state';
import { apiClient } from '@/shared/api';
import { renderWithQuery } from '@/shared/lib/test';

import {
  DEFAULT_FORMULA,
  useFormulaDraftStore,
} from '../model/formula-draft-store';
import { FormulaEditorWidget } from '../ui/formula-editor-widget';

const backtest = vi.fn();
vi.mock('@/features/run-backtest', () => ({
  useBacktest: () => backtest(),
}));

interface EditorStubProps {
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly ariaLabel?: string;
  readonly markers?: readonly { line: number; column: number }[];
}

// Monaco needs a real browser: a textarea stands in, exposing the markers.
vi.mock('next/dynamic', () => ({
  default: () =>
    function EditorStub({
      value,
      onChange,
      ariaLabel,
      markers = [],
    }: EditorStubProps) {
      return (
        <textarea
          aria-label={ariaLabel}
          value={value}
          data-markers={markers
            .map((marker) => `${marker.line}:${marker.column}`)
            .join(',')}
          onChange={(event: ChangeEvent<HTMLTextAreaElement>) =>
            onChange(event.target.value)
          }
        />
      );
    },
}));

const HOUR = 3_600;
const START = Date.UTC(2025, 0, 1) / 1_000;

const RESULT: BacktestResult = {
  id: 'bt',
  metrics: EMPTY_METRICS,
  equity: [
    { time: START, equity: 10_000, drawdownPct: 0 },
    { time: START + 2 * HOUR, equity: 10_100, drawdownPct: 0 },
  ],
  trades: [],
  truncated: false,
};

function withRun(result: BacktestResult | null) {
  backtest.mockReturnValue({
    result,
    resultStatus: result ? 'ready' : 'empty',
    status: 'idle',
    lastRun: result
      ? {
          backtestId: 'bt',
          startedAt: 0,
          finishedAt: 1,
          descriptor: {
            strategyId: 's',
            datasetId: 'public-eth',
            datasetVersionId: 'v1',
            initialCapital: 10_000,
            commissionRate: 0,
          },
        }
      : null,
  });
}

function mockCandles() {
  vi.spyOn(apiClient, 'getMarketSymbols').mockResolvedValue({
    items: [
      {
        symbol: 'ETH/USDT@1h',
        name: 'Ether',
        dataset_id: 'public-eth',
        version_id: 'v2',
        resolution: '1h',
        live: false,
      },
    ],
  });
  vi.spyOn(apiClient, 'getMarketHistory').mockResolvedValue({
    symbol: 'ETH/USDT',
    resolution: '1h',
    items: [
      ['100', '110', '95'],
      ['104', '120', '100'],
      ['110', '115', '105'],
    ].map(([close, high, low], index) => ({
      time: new Date((START + index * HOUR) * 1_000).toISOString(),
      open: '100',
      high: high ?? '0',
      low: low ?? '0',
      close: close ?? '0',
      volume: '12',
    })),
    next_cursor: null,
  });
}

beforeEach(() => {
  localStorage.clear();
  useFormulaDraftStore.setState({
    source: DEFAULT_FORMULA,
    applied: null,
    onChart: true,
    pane: 'separate',
  });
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
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

async function editor() {
  return screen.findByRole('textbox', { name: 'Formule sur les bougies' });
}

describe('FormulaEditorWidget', () => {
  it('asks for a backtest first', () => {
    withRun(null);
    renderWithQuery(<FormulaEditorWidget />);
    expect(
      screen.getByText(/Lance un backtest pour tester une formule/u)
    ).toBeTruthy();
  });

  it('underlines an error, explains it and blocks the run', async () => {
    withRun(RESULT);
    mockCandles();
    renderWithQuery(<FormulaEditorWidget />);

    fireEvent.change(await editor(), { target: { value: 'high -\nlowx' } });

    expect(screen.getByRole('alert').textContent).toBe(
      'Ligne 2, colonne 1 : Champ inconnu « lowx » : utilise open, high, low, close ou volume.'
    );
    expect((await editor()).getAttribute('data-markers')).toBe('2:1');
    expect(
      screen.getByRole('button', { name: 'Exécuter' }).hasAttribute('disabled')
    ).toBe(true);
  });

  it('runs the formula on the backtest candles and reads its curve', async () => {
    withRun(RESULT);
    mockCandles();
    renderWithQuery(<FormulaEditorWidget />);
    expect(
      await screen.findByText(/Exécute la formule pour la calculer sur les 3/u)
    ).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Exécuter' }));

    expect(useFormulaDraftStore.getState().applied).toBe('high - low');
    // high − low: 15, 20, 10.
    expect(
      screen.getByText(
        /^3 valeurs\. Dernière : 10\. Plus bas : 10\. Plus haut : 20\.$/u
      )
    ).toBeTruthy();

    fireEvent.change(await editor(), { target: { value: 'close - open' } });
    expect(screen.getByText(/Modifiée : exécute/u)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Réinitialiser' }));
    expect(await editor()).toHaveProperty('value', 'high - low');
    expect(useFormulaDraftStore.getState().source).toBe('high - low');
  });

  it('runs with Ctrl+Enter in the editor without launching a backtest', async () => {
    withRun(RESULT);
    mockCandles();
    const onWindowKey = vi.fn();
    window.addEventListener('keydown', onWindowKey);
    renderWithQuery(<FormulaEditorWidget />);

    fireEvent.keyDown(await editor(), { key: 'Enter', ctrlKey: true });

    expect(useFormulaDraftStore.getState().applied).toBe('high - low');
    expect(onWindowKey).not.toHaveBeenCalled();
    window.removeEventListener('keydown', onWindowKey);
  });

  it('saves the formula as a custom widget', async () => {
    withRun(RESULT);
    mockCandles();
    const create = vi.spyOn(apiClient, 'createCustomWidget').mockResolvedValue({
      id: 'w9',
      version_id: 'v1',
      kind: 'custom',
      name: 'Amplitude',
      language: 'python',
      source: 'high - low',
      configuration: {},
      created_at: '',
      updated_at: '',
    });
    renderWithQuery(<FormulaEditorWidget />);
    await editor();

    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    const name = screen.getByRole('textbox', { name: 'Nom' });
    expect(document.activeElement).toBe(name);
    fireEvent.change(name, { target: { value: ' Amplitude ' } });
    fireEvent.submit(name.closest('form') ?? name);

    await waitFor(() =>
      expect(create).toHaveBeenCalledWith({
        name: 'Amplitude',
        language: 'python',
        source: 'high - low',
        configuration: {
          description: '',
          category: 'market',
          dataset_id: 'public-eth',
        },
      })
    );
    await waitFor(() =>
      expect(useLabStore.getState().toast?.message).toBe(
        '« Amplitude » enregistré dans Mes widgets et les indicateurs'
      )
    );
  });
});
