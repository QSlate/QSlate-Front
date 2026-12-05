import { describe, expect, it } from 'vitest';

import type { EquityPoint, Trade } from '@/entities/backtest';

import { closedReturnsAt, monthsSeen } from '../model/replay-results';

const at = (iso: string) => Date.parse(iso) / 1_000;
const point = (iso: string, equity: number): EquityPoint => ({
  time: at(iso),
  equity,
  drawdownPct: 0,
});
const EQUITY: readonly EquityPoint[] = [
  point('2025-01-01T00:00:00Z', 10_000),
  point('2025-01-31T00:00:00Z', 10_500),
  point('2025-02-10T00:00:00Z', 10_290),
  point('2025-02-28T00:00:00Z', 11_000),
  point('2025-03-10T00:00:00Z', 11_550),
];

describe('monthsSeen', () => {
  it('keeps the months known at the cursor and marks the running one', () => {
    const { months, partial } = monthsSeen(EQUITY, 3);
    expect(months.map((month) => [month.month, month.returnPct])).toEqual([
      [0, 5],
      [1, -2],
    ]);
    expect(partial).toBe(months[1]);
  });

  it('has no running month at the last point of a month', () => {
    expect(monthsSeen(EQUITY, 4).partial).toBeNull();
  });

  it('has no running month once the whole run is seen', () => {
    const { months, partial } = monthsSeen(EQUITY, EQUITY.length);
    expect(months).toHaveLength(3);
    expect(partial).toBeNull();
  });

  it('is empty before the first equity point', () => {
    expect(monthsSeen(EQUITY, 0)).toEqual({ months: [], partial: null });
  });
});

describe('closedReturnsAt', () => {
  const trade = (exitTime: number | null, pnlPct: number | null): Trade => ({
    id: String(exitTime),
    side: 'long',
    entryTime: 0,
    exitTime,
    entryPrice: 1,
    exitPrice: null,
    sizeUsd: 1,
    pnlUsd: null,
    pnlPct,
    feeUsd: 0,
    exitReason: null,
  });

  it('keeps only the trades closed at or before the cursor', () => {
    const trades = [
      trade(10, -4),
      trade(20, 12),
      trade(null, 3),
      trade(15, null),
    ];
    expect(closedReturnsAt(trades, 9)).toEqual([]);
    expect(closedReturnsAt(trades, 10)).toEqual([-4]);
    expect(closedReturnsAt(trades, 20)).toEqual([-4, 12]);
  });
});
