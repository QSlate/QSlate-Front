import { describe, expect, it } from 'vitest';

import { type BacktestResult, EMPTY_METRICS, type Trade } from '../result';
import { createResultTimeline } from '../result-at';

const T0 = Date.UTC(2025, 0, 1) / 1_000;
const H = 3_600;

function trade(patch: Partial<Trade> & Pick<Trade, 'id'>): Trade {
  return {
    side: 'long',
    entryTime: T0,
    exitTime: null,
    entryPrice: 100,
    exitPrice: null,
    sizeUsd: 1_000,
    pnlUsd: null,
    pnlPct: null,
    feeUsd: null,
    exitReason: null,
    ...patch,
  };
}

const RESULT: BacktestResult = {
  id: 'bt',
  metrics: { ...EMPTY_METRICS, initialCapital: 10_000 },
  equity: [
    { time: T0, equity: 10_000, drawdownPct: 0 },
    { time: T0 + H, equity: 9_500, drawdownPct: -5 },
    { time: T0 + 2 * H, equity: 9_800, drawdownPct: -2 },
    { time: T0 + 3 * H, equity: 10_500, drawdownPct: 0 },
  ],
  // Out of order on purpose: lookups must not depend on the API order.
  trades: [
    trade({
      id: 'late',
      entryTime: T0 + 2 * H,
      exitTime: T0 + 3 * H,
      pnlUsd: 120,
    }),
    trade({
      id: 'early',
      entryTime: T0,
      exitTime: T0 + H,
      pnlUsd: -40,
    }),
  ],
  truncated: false,
};

describe('createResultTimeline', () => {
  const timeline = createResultTimeline(RESULT);

  it('knows nothing before the first equity point', () => {
    expect(timeline.at(T0 - 1)).toMatchObject({
      equityCount: 0,
      capital: null,
      returnPct: null,
      maxDrawdownPct: null,
      openedTrades: 0,
      closedTrades: 0,
      winRatePct: null,
      latestTradeId: null,
    });
  });

  it('reads the capital and the worst drawdown reached so far', () => {
    const at = timeline.at(T0 + 2 * H + 30);
    expect(at.equityCount).toBe(3);
    expect(at.capital).toBe(9_800);
    expect(at.netProfitUsd).toBe(-200);
    expect(at.returnPct).toBeCloseTo(-2);
    // The current gap is −2 %, but −5 % was already reached.
    expect(at.maxDrawdownPct).toBe(-5);
  });

  it('counts trades entered and exited so far, and the latest one', () => {
    const at = timeline.at(T0 + 2 * H);
    expect(at.openedTrades).toBe(2);
    expect(at.closedTrades).toBe(1);
    expect(at.winningTrades).toBe(0);
    expect(at.losingTrades).toBe(1);
    expect(at.winRatePct).toBe(0);
    expect(at.latestTradeId).toBe('late');
  });

  it('matches the final figures at the end of the run', () => {
    const at = timeline.at(T0 + 10 * H);
    expect(at.capital).toBe(10_500);
    expect(at.returnPct).toBeCloseTo(5);
    expect(at.closedTrades).toBe(2);
    expect(at.winRatePct).toBe(50);
    expect(at.latestTradeId).toBe('late');
  });

  it('tells which trades are still running at a moment', () => {
    const [late] = RESULT.trades;
    if (!late) throw new Error('fixture');
    expect(timeline.isOpenAt(late, T0 + H)).toBe(false);
    expect(timeline.isOpenAt(late, T0 + 2 * H)).toBe(true);
    expect(timeline.isOpenAt(late, T0 + 3 * H)).toBe(false);
    expect(
      timeline.isOpenAt(trade({ id: 'open', entryTime: T0 }), T0 + 9 * H)
    ).toBe(true);
  });
});
