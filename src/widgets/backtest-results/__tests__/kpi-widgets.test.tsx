// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  type BacktestResult,
  EMPTY_METRICS,
  useReplayCursorStore,
} from '@/entities/backtest';

import { CapitalChartWidget, MonthlyReturnsWidget } from '../ui/chart-widgets';
import {
  MaxDrawdownWidget,
  NetReturnWidget,
  SharpeWidget,
  WinRateWidget,
} from '../ui/kpi-widgets';
import {
  TradeDistributionWidget,
  TradesTableWidget,
} from '../ui/trade-widgets';

const backtest = vi.fn();
vi.mock('@/features/run-backtest', () => ({
  useBacktest: () => backtest(),
}));

const RESULT: BacktestResult = {
  id: 'bt',
  metrics: {
    ...EMPTY_METRICS,
    returnPct: 18.4,
    netProfitUsd: 1842,
    initialCapital: 10_000,
    finalCapital: 11_842,
    maxDrawdownPct: 4.2,
    totalTrades: 0,
  },
  equity: [],
  trades: [],
  truncated: false,
};

const RESULT_TRADE: BacktestResult['trades'][number] = {
  id: 't',
  side: 'long',
  entryTime: 1,
  exitTime: 2,
  entryPrice: 10,
  exitPrice: 11,
  sizeUsd: 100,
  pnlUsd: 10,
  pnlPct: 10,
  feeUsd: 0,
  exitReason: 'Take Profit',
};

function withResult(result: BacktestResult | null, status = 'idle') {
  backtest.mockReturnValue({
    result,
    resultStatus: result ? 'ready' : 'empty',
    status,
  });
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('result widgets', () => {
  it('shows empty states without a backtest (no fake values)', () => {
    withResult(null);
    render(<NetReturnWidget />);
    expect(screen.getByText('Disponible après un backtest')).toBeTruthy();
  });

  it('shows the net return with an arrow and the capital change', () => {
    withResult(RESULT);
    render(<NetReturnWidget />);
    expect(screen.getByText('+18,4 %')).toBeTruthy();
    expect(screen.getByText('+1 842 USD')).toBeTruthy();
  });

  it('shows the drawdown as a loss and hides unreported metrics', () => {
    withResult(RESULT);
    render(<MaxDrawdownWidget />);
    expect(screen.getByText('−4,2 %')).toBeTruthy();
    cleanup();
    render(<WinRateWidget />);
    expect(screen.getByText(/Aucun trade/)).toBeTruthy();
  });

  it('hides a degenerate Sharpe ratio', () => {
    withResult({
      ...RESULT,
      metrics: { ...RESULT.metrics, totalTrades: 3, sharpe: -5.6e15 },
    });
    render(<SharpeWidget />);
    expect(screen.getByText('—')).toBeTruthy();
    expect(screen.getByText(/Trop peu de variations/)).toBeTruthy();
  });

  it('shows no Sharpe ratio when the run has no trade', () => {
    withResult({ ...RESULT, metrics: { ...RESULT.metrics, sharpe: 0 } });
    render(<SharpeWidget />);
    expect(screen.getByText('—')).toBeTruthy();
    expect(screen.getByText('Aucun trade sur la période')).toBeTruthy();
    expect(screen.queryByText(/Rendement faible/)).toBeNull();
  });

  it('marks widgets busy while a run is live', () => {
    withResult(RESULT, 'running');
    render(<TradesTableWidget />);
    expect(
      screen.getByRole('group', { name: 'Trades' }).getAttribute('aria-busy')
    ).toBe('true');
  });

  it('filters trades by outcome', () => {
    withResult({
      ...RESULT,
      trades: [
        {
          id: 'a',
          side: 'long',
          entryTime: 1,
          exitTime: 2,
          entryPrice: 10,
          exitPrice: 11,
          sizeUsd: 100,
          pnlUsd: 10,
          pnlPct: 10,
          feeUsd: 0,
          exitReason: 'Take Profit',
        },
        {
          id: 'b',
          side: 'short',
          entryTime: 3,
          exitTime: 4,
          entryPrice: 10,
          exitPrice: 11,
          sizeUsd: 100,
          pnlUsd: -10,
          pnlPct: -10,
          feeUsd: 0,
          exitReason: 'Stop Loss',
        },
      ],
    });
    render(<TradesTableWidget />);
    expect(screen.getAllByRole('row')).toHaveLength(3);
    screen.getByRole('button', { name: 'Perdants' }).click();
  });

  it('labels the trade distribution axes and explains each bar', () => {
    const trade = RESULT_TRADE;
    withResult({
      ...RESULT,
      trades: [
        { ...trade, id: 'a', pnlPct: 10 },
        { ...trade, id: 'b', pnlPct: -10 },
        { ...trade, id: 'c', pnlPct: 5 },
      ],
    });
    render(<TradeDistributionWidget />);
    expect(screen.getAllByText('0').length).toBeGreaterThan(1);
    expect(screen.getByText('+10 %')).toBeTruthy();
    expect(screen.getByText('−10 %')).toBeTruthy();
    const chart = screen.getByRole('group', {
      name: /Histogramme des trades/,
    });
    expect(
      document.getElementById(chart.getAttribute('aria-describedby') ?? '')
        ?.textContent
    ).toBe(
      '3 trades : 2 gagnants, 1 perdant. Meilleur : +10,0 %, pire : −10,0 %. Tranche la plus fréquente : −10,0 % à 0,0 % (1).'
    );
    fireEvent.keyDown(chart, { key: 'ArrowRight' });
    expect(screen.getByRole('status').textContent).toMatch(/1 trade$/u);
  });

  it('switches the trade distribution to a visible data table', () => {
    withResult({
      ...RESULT,
      trades: [
        { ...RESULT_TRADE, id: 'a', pnlPct: 10 },
        { ...RESULT_TRADE, id: 'b', pnlPct: -10 },
      ],
    });
    render(<TradeDistributionWidget />);

    fireEvent.click(screen.getByRole('button', { name: 'Données' }));

    expect(screen.queryByRole('group', { name: /Histogramme/ })).toBeNull();
    const region = screen.getByRole('region', {
      name: 'Nombre de trades par tranche de rendement',
    });
    expect(region.className).not.toContain('sr-only');
    expect(
      screen.getAllByRole('rowheader').map((cell) => cell.textContent)
    ).toContain('-10,0 à 0,0 %');
    fireEvent.click(screen.getByRole('button', { name: 'Graphique' }));
    expect(
      screen.getByRole('group', { name: /Histogramme des trades/ })
    ).toBeTruthy();
  });
});

describe('result widgets during a replay', () => {
  const T0 = Date.UTC(2025, 0, 1) / 1_000;
  const H = 3_600;
  const REPLAYED: BacktestResult = {
    ...RESULT,
    metrics: {
      ...RESULT.metrics,
      sharpe: 1.4,
      totalTrades: 2,
      winRatePct: 50,
      winningTrades: 1,
      losingTrades: 1,
    },
    equity: [
      { time: T0, equity: 10_000, drawdownPct: 0 },
      { time: T0 + H, equity: 9_600, drawdownPct: -4 },
      { time: T0 + 2 * H, equity: 10_200, drawdownPct: 0 },
      { time: T0 + 3 * H, equity: 11_842, drawdownPct: 0 },
    ],
    trades: [
      {
        ...RESULT_TRADE,
        id: 'first',
        entryTime: T0,
        exitTime: T0 + H,
        exitPrice: 9,
        pnlUsd: -40,
        pnlPct: -4,
        exitReason: 'Stop Loss',
      },
      {
        ...RESULT_TRADE,
        id: 'second',
        entryTime: T0 + 2 * H,
        exitTime: T0 + 3 * H,
        exitPrice: 12,
        pnlUsd: 120,
        pnlPct: 12,
        exitReason: 'Take Profit',
      },
    ],
  };

  function replayAt(time: number) {
    act(() =>
      useReplayCursorStore
        .getState()
        .publish({ backtestId: 'bt', time, playing: false })
    );
  }

  afterEach(() => {
    useReplayCursorStore.setState({ cursor: null, leaveCount: 0 });
  });

  it('shows the KPIs at the cursor, then the final values once left', () => {
    withResult(REPLAYED);
    render(
      <>
        <NetReturnWidget />
        <MaxDrawdownWidget />
        <SharpeWidget />
        <WinRateWidget />
      </>
    );
    replayAt(T0 + 2 * H);

    const net = screen.getByRole('group', { name: 'Rendement net' });
    expect(net.textContent).toContain('▲+2,0 %');
    expect(net.textContent).toContain('+200 USD');
    const drawdown = screen.getByRole('group', { name: 'Baisse maximale' });
    expect(drawdown.textContent).toContain('▼−4,0 %');
    expect(drawdown.textContent).toContain('Pire baisse jusqu’à cet instant');
    const sharpe = screen.getByRole('group', { name: 'Ratio de Sharpe' });
    expect(sharpe.textContent).toContain('Visible à la fin du replay');
    expect(sharpe.textContent).not.toContain('1,40');
    const wins = screen.getByRole('group', { name: 'Trades gagnants' });
    expect(wins.textContent).toContain('0,0 %');
    expect(wins.textContent).toContain('0 ▲ · 1 ▼ sur 1');

    act(() => useReplayCursorStore.getState().leave());
    expect(net.textContent).toContain('▲+18,4 %');
    expect(sharpe.textContent).toContain('1,40');
  });

  it('says so before any trade is closed', () => {
    withResult(REPLAYED);
    render(<WinRateWidget />);
    replayAt(T0);

    expect(
      screen.getByRole('group', { name: 'Trades gagnants' }).textContent
    ).toContain('Aucun trade clôturé pour l’instant');
  });

  it('lists only the trades entered so far and hides the outcome of a running one', () => {
    withResult(REPLAYED);
    render(<TradesTableWidget />);
    replayAt(T0 + 2 * H);

    const rows = screen.getAllByRole('row').slice(1);
    expect(rows).toHaveLength(2);
    const [running, done] = rows;
    if (!running || !done) throw new Error('rows');
    // Newest first, and the latest order is marked.
    expect(running.getAttribute('aria-current')).toBe('true');
    expect(within(running).getAllByText('En cours')).toHaveLength(2);
    expect(running.textContent).not.toContain('Take Profit');
    expect(running.textContent).not.toContain('12,00');
    expect(done.textContent).toContain('Stop Loss');

    fireEvent.click(screen.getByRole('button', { name: 'Gagnants' }));
    expect(screen.getByText('Aucun trade dans cette catégorie.')).toBeTruthy();
  });

  it('tells when no trade was entered yet at the cursor', () => {
    withResult(REPLAYED);
    render(<TradesTableWidget />);
    replayAt(T0 - 1);

    expect(
      screen.getByText('Aucun trade ouvert à cet instant du replay.')
    ).toBeTruthy();
  });

  it('counts in the distribution only the trades closed at the cursor', () => {
    withResult(REPLAYED);
    render(<TradeDistributionWidget />);
    const counts = () =>
      within(
        screen.getByRole('table', {
          name: 'Nombre de trades par tranche de rendement',
          hidden: true,
        })
      )
        .getAllByRole('row', { hidden: true })
        .slice(1)
        .map((row) => Number(row.lastElementChild?.textContent));
    const bins = counts().length;

    replayAt(T0);
    expect(
      screen.getByText('Aucun trade clôturé à cet instant du replay.')
    ).toBeTruthy();
    expect(counts()).toHaveLength(bins);
    expect(counts().every((count) => count === 0)).toBe(true);

    replayAt(T0 + 2 * H);
    expect(counts()).toHaveLength(bins);
    expect(counts().reduce((total, count) => total + count, 0)).toBe(1);
    expect(screen.getByText(/^1 trade : 0 gagnant, 1 perdant/u)).toBeTruthy();

    act(() => useReplayCursorStore.getState().leave());
    expect(counts().reduce((total, count) => total + count, 0)).toBe(2);
  });

  it('shows the monthly returns known at the cursor, the last one running', () => {
    const at = (iso: string) => Date.parse(iso) / 1_000;
    withResult({
      ...REPLAYED,
      equity: [
        { time: at('2025-01-01T00:00:00Z'), equity: 10_000, drawdownPct: 0 },
        { time: at('2025-01-31T00:00:00Z'), equity: 10_500, drawdownPct: 0 },
        { time: at('2025-02-10T00:00:00Z'), equity: 10_290, drawdownPct: -2 },
        { time: at('2025-02-28T00:00:00Z'), equity: 11_000, drawdownPct: 0 },
        { time: at('2025-03-10T00:00:00Z'), equity: 11_550, drawdownPct: 0 },
      ],
    });
    render(<MonthlyReturnsWidget />);
    const rows = () =>
      within(
        screen.getByRole('table', {
          name: 'Rendement de chaque mois, en pourcentage',
          hidden: true,
        })
      )
        .getAllByRole('row', { hidden: true })
        .slice(1)
        .map((row) => row.textContent?.replace(/[\u00a0\u202f]/gu, ' '));

    replayAt(at('2025-02-10T00:00:00Z'));
    expect(rows()).toEqual([
      'Janv. 2025▲ +5,0 %',
      'Févr. 2025 (en cours)▼ −2,0 %',
    ]);
    expect(screen.getByText(/Févr\. 2025 est en cours\.$/u)).toBeTruthy();
    expect(
      screen.getByTitle(/^Févr\. 2025 : .*2,0 % \(mois en cours\)$/u)
    ).toBeTruthy();

    act(() => useReplayCursorStore.getState().leave());
    expect(rows()).toHaveLength(3);
    expect(rows().some((row) => row?.includes('en cours'))).toBe(false);
  });

  it('says so before the first equity point of a replay', () => {
    withResult(REPLAYED);
    render(<MonthlyReturnsWidget />);
    replayAt(T0 - 1);
    expect(
      screen.getByText('Aucun point de capital à cet instant du replay.')
    ).toBeTruthy();
  });

  it('keeps the capital reading and table at the cursor', () => {
    withResult(REPLAYED);
    render(<CapitalChartWidget />);
    replayAt(T0 + H);

    const summary = screen.getByText(/^Le capital passe de/u);
    expect(summary.textContent?.replace(/[\u00a0\u202f]/gu, ' ')).toContain(
      'à 9 600 USD le 01 janv. 2025'
    );
    expect(summary.textContent).not.toContain('11');

    act(() => useReplayCursorStore.getState().leave());
    expect(
      screen
        .getByText(/^Le capital passe de/u)
        .textContent?.replace(/[\u00a0\u202f]/gu, ' ')
    ).toContain('à 11 842 USD');
  });
});
