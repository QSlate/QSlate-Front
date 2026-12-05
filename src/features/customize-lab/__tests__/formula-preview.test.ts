import { describe, expect, it } from 'vitest';

import { computeCurve, FORMULA_EXAMPLES } from '../model/formula-preview';

const bar = { time: 42, open: 100, high: 110, low: 90, close: 105, volume: 2 };

describe('OHLCV formula preview', () => {
  it('recomputes each bar, preserving times and the order of operations', () => {
    expect(
      computeCurve(FORMULA_EXAMPLES[1].source, [
        bar,
        { ...bar, time: 43, close: 95 },
      ])
    ).toEqual([
      { time: 42, value: 5 },
      { time: 43, value: -5 },
    ]);
    expect(computeCurve('-volume + (high-low) * 2', [bar])[0]?.value).toBe(38);
  });
  it.each([
    '1 / 0',
    'open *',
    'close ** 2',
    'open()',
    'volume\nclose',
    '('.repeat(2048) + 'close',
  ])('rejects invalid, unsupported or oversized expressions', (formula) => {
    expect(() => computeCurve(formula, [bar])).toThrow();
  });
});
