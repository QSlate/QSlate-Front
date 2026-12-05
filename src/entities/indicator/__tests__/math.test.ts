import { describe, expect, it } from 'vitest';

import { bollinger, ema, rsi, sma } from '..';

function bars(closes: readonly number[]) {
  return closes.map((close, index) => ({ time: 100 + index, close }));
}

const values = (points: readonly { value: number }[]) =>
  points.map((point) => point.value);

describe('indicator math', () => {
  it('averages the last closes and waits for a full period', () => {
    const points = sma(bars([1, 2, 3, 4, 5]), 3);
    expect(values(points)).toEqual([2, 3, 4]);
    expect(points[0]?.time).toBe(102);
    expect(sma(bars([1, 2]), 3)).toEqual([]);
  });

  it('seeds the EMA with the SMA, then weights recent closes', () => {
    // alpha = 2 / (3 + 1) = 0.5
    expect(values(ema(bars([1, 2, 3, 4, 5]), 3))).toEqual([2, 3, 4]);
    expect(values(ema(bars([10, 10, 10, 40]), 3))).toEqual([10, 25]);
  });

  it('draws Bollinger bands at n population deviations', () => {
    const bands = bollinger(bars([1, 3]), 2, 2);
    expect(values(bands.middle)).toEqual([2]);
    expect(values(bands.upper)).toEqual([4]);
    expect(values(bands.lower)).toEqual([0]);
  });

  it('collapses the bands on flat prices without going below zero spread', () => {
    const bands = bollinger(bars([0.1, 0.1, 0.1, 0.1]), 3, 2);
    for (const [upper, lower] of values(bands.upper).map((value, index) => [
      value,
      bands.lower[index]?.value,
    ]))
      expect(upper).toBeCloseTo(lower ?? NaN);
  });

  it('computes Wilder RSI from the first full period', () => {
    // Changes +1, −1, +1 with period 2: 50, then 75.
    const points = rsi(bars([1, 2, 1, 2]), 2);
    expect(values(points)).toEqual([50, 75]);
    expect(points[0]?.time).toBe(102);
  });

  it('pins the RSI at 100 on a steady rise and 50 on flat prices', () => {
    expect(values(rsi(bars([1, 2, 3, 4]), 2))).toEqual([100, 100]);
    expect(values(rsi(bars([5, 5, 5, 5]), 2))).toEqual([50, 50]);
  });
});
