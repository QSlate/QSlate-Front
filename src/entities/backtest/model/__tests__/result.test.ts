import { describe, expect, it } from 'vitest';

import {
  computeMonthlyReturns,
  computeReturnHistogram,
  countInBins,
  parseMetrics,
} from '../result';

const DAY = 86_400;
const JAN_1 = Date.parse('2024-01-01T00:00:00Z') / 1_000;

describe('backtest result model', () => {
  it('keeps unreported metrics null', () => {
    const metrics = parseMetrics({ return_pct: 0, sharpe_ratio: 'x' });
    expect(metrics.returnPct).toBe(0);
    expect(metrics.sharpe).toBeNull();
    expect(metrics.maxDrawdownPct).toBeNull();
  });

  it('chains monthly returns from the previous month close', () => {
    const months = computeMonthlyReturns([
      { time: JAN_1, equity: 100, drawdownPct: 0 },
      { time: JAN_1 + 30 * DAY, equity: 110, drawdownPct: 0 },
      { time: JAN_1 + 45 * DAY, equity: 99, drawdownPct: -10 },
    ]);
    expect(
      months.map((month) => [month.month, Number(month.returnPct.toFixed(2))])
    ).toEqual([
      [0, 10],
      [1, -10],
    ]);
  });

  it('bins trade returns with zero on an edge', () => {
    const bins = computeReturnHistogram([-2.5, -0.5, 0.5, 1, 3]);
    expect(bins.reduce((total, bin) => total + bin.count, 0)).toBe(5);
    expect(bins.some((bin) => bin.from === 0 || bin.to === 0)).toBe(true);
    expect(computeReturnHistogram([])).toEqual([]);
  });
});

describe('countInBins', () => {
  const bins = computeReturnHistogram([-4, 2, 12]);

  it('counts a subset in the bins of the whole run', () => {
    const counted = countInBins([-4, 12], bins);
    expect(counted.map((bin) => [bin.from, bin.to])).toEqual(
      bins.map((bin) => [bin.from, bin.to])
    );
    expect(counted.reduce((total, bin) => total + bin.count, 0)).toBe(2);
    expect(counted.find((bin) => bin.from <= -4 && -4 < bin.to)?.count).toBe(1);
  });

  it('matches the whole run histogram with every value', () => {
    expect(countInBins([-4, 2, 12], bins)).toEqual(bins);
  });

  it('starts empty and ignores values outside the bins', () => {
    expect(countInBins([], bins).every((bin) => bin.count === 0)).toBe(true);
    expect(
      countInBins([-1_000, 1_000, Number.NaN], bins).every(
        (bin) => bin.count === 0
      )
    ).toBe(true);
  });
});
