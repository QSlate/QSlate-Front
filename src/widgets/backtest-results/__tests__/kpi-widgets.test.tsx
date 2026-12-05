// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { type BacktestResult, EMPTY_METRICS } from '@/entities/backtest';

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
