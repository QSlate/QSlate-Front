import { describe, expect, it } from 'vitest';

import { formulaRows, formulaSummary } from '../model/formula-summary';

const T0 = Date.UTC(2025, 2, 18, 12) / 1_000;
const H = 3_600;

/** French formats use (narrow) no-break spaces. */
function plain(text: string): string {
  return text.replace(/[  ]/gu, ' ');
}

describe('formula summary', () => {
  it('reads the range, the last value and the extremes with their time', () => {
    const summary = formulaSummary(
      [
        { time: T0, value: 300 },
        { time: T0 + H, value: 1_345.81 },
        { time: T0 + 2 * H, value: 232.53 },
        { time: T0 + 3 * H, value: 415.21 },
      ],
      'BTC / USDT · 1 h'
    );
    expect(plain(summary)).toBe(
      '4 valeurs sur BTC / USDT · 1 h, du 18 mars 2025, 12:00 UTC au 18 mars 2025, 15:00 UTC. ' +
        'Dernière : 415,21. Plus bas : 232,53 le 18 mars 2025, 14:00 UTC. ' +
        'Plus haut : 1 345,81 le 18 mars 2025, 13:00 UTC.'
    );
  });

  it('handles a single value and an empty curve', () => {
    expect(
      plain(formulaSummary([{ time: T0, value: 2 }], 'ETH')).startsWith(
        '1 valeur sur ETH'
      )
    ).toBe(true);
    expect(formulaSummary([], 'ETH')).toBe('Aucune valeur sur ETH.');
  });

  it('lists the newest candle first in the data view', () => {
    expect(
      formulaRows([
        { time: T0, value: 1.5 },
        { time: T0 + H, value: -2 },
      ]).map((row) => row.map(plain))
    ).toEqual([
      ['18 mars 2025, 13:00 UTC', '-2'],
      ['18 mars 2025, 12:00 UTC', '1,5'],
    ]);
  });
});
