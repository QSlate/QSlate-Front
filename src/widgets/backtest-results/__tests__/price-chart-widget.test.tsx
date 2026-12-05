// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  screen,
  within,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { type BacktestResult, EMPTY_METRICS } from '@/entities/backtest';
import { useIndicatorStore } from '@/features/chart-indicators';
import { apiClient } from '@/shared/api';
import { renderWithQuery } from '@/shared/lib/test';

import { useFormulaDraftStore } from '../model/formula-draft-store';
import { PriceChartWidget } from '../ui/price-chart-widget';

const backtest = vi.fn();
vi.mock('@/features/run-backtest', () => ({
  useBacktest: () => backtest(),
}));
// The canvas needs a real browser: the widget logic is what is tested here.
vi.mock('next/dynamic', () => ({
  default: () =>
    function CanvasStub() {
      return <div data-chart="stub" />;
    },
}));

const HOUR = 3_600;
const START = Date.UTC(2025, 0, 1) / 1_000;

const RESULT: BacktestResult = {
  id: 'bt',
  metrics: EMPTY_METRICS,
  equity: [
    { time: START, equity: 10_000, drawdownPct: 0 },
    { time: START + HOUR, equity: 10_100, drawdownPct: 0 },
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

afterEach(() => {
  cleanup();
  useIndicatorStore.getState().reset();
  useFormulaDraftStore.setState({ applied: null, onChart: true });
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

describe('PriceChartWidget', () => {
  it('shows an empty state without a backtest', () => {
    withRun(null);
    renderWithQuery(<PriceChartWidget />);
    expect(screen.getByText(/Lance un backtest pour voir/)).toBeTruthy();
  });

  it('loads the run candles and shows the OHLC legend and data table', async () => {
    withRun(RESULT);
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
    const history = vi.spyOn(apiClient, 'getMarketHistory').mockResolvedValue({
      symbol: 'ETH/USDT',
      resolution: '1h',
      items: [
        {
          time: new Date(START * 1_000).toISOString(),
          open: '100',
          high: '110',
          low: '95',
          close: '105',
          volume: '12',
        },
      ],
      next_cursor: null,
    });
    renderWithQuery(<PriceChartWidget />);
    expect(await screen.findByText(/▲ \+5,00 %/u)).toBeTruthy();
    expect(history).toHaveBeenCalledWith(
      expect.objectContaining({ symbol: 'ETH/USDT@1h', version_id: 'v1' })
    );
    expect(
      screen.getByRole('region', { name: /Prix mensuels de ETH \/ USDT/ })
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: '1 mois' })).toBeTruthy();
  });

  it('lets keyboard users walk through the candles', async () => {
    withRun(RESULT);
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
    const candle = (offset: number, close: string) => ({
      time: new Date((START + offset * HOUR) * 1_000).toISOString(),
      open: '100',
      high: '110',
      low: '95',
      close,
      volume: '12',
    });
    vi.spyOn(apiClient, 'getMarketHistory').mockResolvedValue({
      symbol: 'ETH/USDT',
      resolution: '1h',
      items: [candle(0, '101'), candle(1, '102'), candle(2, '103')],
      next_cursor: null,
    });
    renderWithQuery(<PriceChartWidget />);

    const chart = await screen.findByRole('group', {
      name: /Bougies de ETH \/ USDT/,
    });
    expect(
      document.getElementById(chart.getAttribute('aria-describedby') ?? '')
        ?.textContent
    ).toMatch(/^3 bougies du 01 janv\. 2025/u);
    const live = () =>
      chart.querySelector('[aria-live="polite"]')?.textContent ?? '';

    fireEvent.keyDown(chart, { key: 'ArrowLeft' });
    expect(live()).toMatch(/clôture 103/u);
    fireEvent.keyDown(chart, { key: 'ArrowLeft' });
    expect(live()).toMatch(/clôture 102/u);
    fireEvent.keyDown(chart, { key: 'Home' });
    expect(live()).toMatch(/clôture 101/u);
    fireEvent.keyDown(chart, { key: 'PageDown' });
    expect(live()).toMatch(/clôture 103/u);
    fireEvent.keyDown(chart, { key: 'Escape' });
    expect(live()).toBe('');
  });

  it('switches the price chart to its monthly data', async () => {
    withRun(RESULT);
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
        {
          time: new Date(START * 1_000).toISOString(),
          open: '100',
          high: '110',
          low: '95',
          close: '105',
          volume: '12',
        },
      ],
      next_cursor: null,
    });
    renderWithQuery(<PriceChartWidget />);

    fireEvent.click(await screen.findByRole('button', { name: 'Données' }));

    expect(screen.queryByRole('group', { name: /Bougies/ })).toBeNull();
    expect(
      screen.getByRole('region', { name: /Prix mensuels de ETH \/ USDT/ })
        .className
    ).not.toContain('sr-only');
    expect(screen.getByRole('rowheader', { name: 'Janv. 2025' })).toBeTruthy();
  });

  function mockThreeCandles() {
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
      items: ['100', '102', '104'].map((close, index) => ({
        time: new Date((START + index * HOUR) * 1_000).toISOString(),
        open: '100',
        high: '110',
        low: '95',
        close,
        volume: '12',
      })),
      next_cursor: null,
    });
  }

  it('shows indicator values in the legend and the data view', async () => {
    withRun(RESULT);
    mockThreeCandles();
    useIndicatorStore.getState().add('sma');
    const [sma] = useIndicatorStore.getState().indicators;
    if (!sma) throw new Error('layer');
    useIndicatorStore.getState().update(sma.id, { period: 2 });
    renderWithQuery(<PriceChartWidget />);

    const chart = await screen.findByRole('group', { name: /Bougies de/ });
    // Legend at the last candle: SMA 2 of 102 and 104.
    expect(chart.textContent).toContain('SMA 2 103');
    expect(
      screen.getByRole('button', { name: /Indicateurs/ }).textContent
    ).toBe('Indicateurs · 1');

    fireEvent.click(screen.getByRole('button', { name: 'Données' }));
    expect(screen.getByRole('columnheader', { name: 'SMA 2' })).toBeTruthy();
    const row = screen.getByRole('rowheader', {
      name: 'Janv. 2025',
    }).parentElement;
    if (!row) throw new Error('row');
    expect(within(row).getByText('103')).toBeTruthy();
  });

  it('flags a formula the local preview cannot draw', async () => {
    withRun(RESULT);
    mockThreeCandles();
    vi.spyOn(apiClient, 'getCustomWidgets').mockResolvedValue({ items: [] });
    vi.spyOn(apiClient, 'getCustomWidget').mockResolvedValue({
      id: 'w1',
      version_id: 'v1',
      kind: 'custom',
      name: 'Racine',
      language: 'python',
      source: 'sqrt(close)',
      configuration: {},
      created_at: '',
      updated_at: '',
    });
    useIndicatorStore.getState().addFormula('w1', 'Racine');
    renderWithQuery(<PriceChartWidget />);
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

    fireEvent.click(await screen.findByRole('button', { name: /Indicateurs/ }));

    expect((await screen.findByRole('alert')).textContent).toMatch(
      /sort de l’aperçu local/u
    );
  });

  it('draws the formula run in the editor, until it is switched off', async () => {
    withRun(RESULT);
    mockThreeCandles();
    useFormulaDraftStore.setState({
      source: 'close - open',
      applied: 'close - open',
      onChart: true,
      pane: 'separate',
    });
    renderWithQuery(<PriceChartWidget />);

    const chart = await screen.findByRole('group', { name: /Bougies de/ });
    // Last candle: close 104 − open 100.
    expect(chart.textContent).toContain('Formule en cours 4');

    act(() => useFormulaDraftStore.getState().setOnChart(false));
    expect(chart.textContent).not.toContain('Formule en cours');
  });
});
