import { describe, expect, it } from 'vitest';

import {
  capitalSummary,
  distributionSummary,
  drawdownSummary,
  monthlySummary,
  priceSummary,
} from '../model/chart-summaries';

const DAY = 86_400;
const START = Date.UTC(2025, 0, 1) / 1_000;

/** French number formats use (narrow) no-break spaces. */
function plain(text: string): string {
  return text.replace(/[  ]/gu, ' ');
}

describe('chart summaries', () => {
  it('reads the capital curve with its direction in words', () => {
    const summary = capitalSummary([
      { time: START, equity: 10_000, drawdownPct: 0 },
      { time: START + DAY, equity: 9_500, drawdownPct: -5 },
      { time: START + 2 * DAY, equity: 11_000, drawdownPct: 0 },
    ]);
    expect(plain(summary)).toBe(
      'Le capital passe de 10 000 USD le 01 janv. 2025 à 11 000 USD le 03 janv. 2025, en hausse de 10,0 %. ' +
        'Plus haut : 11 000 USD le 03 janv. 2025. Plus bas : 9 500 USD le 02 janv. 2025.'
    );
    expect(capitalSummary([])).toBe('Aucune donnée de capital.');
  });

  it('reads the worst drawdown and the time spent under a peak', () => {
    const summary = drawdownSummary([
      { time: START, equity: 10_000, drawdownPct: 0 },
      { time: START + DAY, equity: 9_000, drawdownPct: -10 },
      { time: START + 2 * DAY, equity: 9_500, drawdownPct: -5 },
      { time: START + 3 * DAY, equity: 10_500, drawdownPct: 0 },
    ]);
    expect(plain(summary)).toBe(
      'Pire baisse : 10,0 % sous le précédent sommet, le 02 janv. 2025. Le capital est sous un sommet 50 % du temps.'
    );
    expect(drawdownSummary([{ time: START, equity: 1, drawdownPct: 0 }])).toBe(
      'Le capital ne baisse jamais sous son précédent sommet.'
    );
  });

  it('reads the best and worst months', () => {
    const summary = monthlySummary([
      { year: 2025, month: 0, returnPct: 2.5 },
      { year: 2025, month: 1, returnPct: -1.2 },
      { year: 2025, month: 2, returnPct: 0 },
    ]);
    expect(plain(summary)).toBe(
      '3 mois : 1 en hausse, 1 en baisse. Meilleur mois : janv. 2025 (+2,5 %). Pire mois : févr. 2025 (−1,2 %).'
    );
  });

  it('names the month still running at the replay cursor', () => {
    const running = { year: 2025, month: 1, returnPct: -2 };
    const summary = monthlySummary(
      [{ year: 2025, month: 0, returnPct: 5 }, running],
      running
    );
    expect(plain(summary)).toBe(
      '2 mois : 1 en hausse, 1 en baisse. Meilleur mois : janv. 2025 (+5,0 %). Pire mois : févr. 2025 (−2,0 %). Févr. 2025 est en cours.'
    );
  });

  it('reads the price range of the candles', () => {
    const summary = priceSummary([
      { time: START, open: 100, high: 110, low: 95, close: 105, volume: 1 },
      {
        time: START + DAY,
        open: 105,
        high: 120,
        low: 90,
        close: 84,
        volume: 1,
      },
    ]);
    expect(plain(summary)).toMatch(
      /^2 bougies du 01 janv\. 2025 au 02 janv\. 2025\. .*en baisse de 20,0 %\. Plus haut : 120.* Plus bas : 90/u
    );
    expect(priceSummary([])).toBe('Aucune bougie.');
  });

  it('counts winners and losers with French plurals', () => {
    const summary = distributionSummary(
      [4, -2],
      [{ from: -5, to: 0, count: 1 }]
    );
    expect(plain(summary)).toBe(
      '2 trades : 1 gagnant, 1 perdant. Meilleur : +4,0 %, pire : −2,0 %. Tranche la plus fréquente : −5,0 % à 0,0 % (1).'
    );
    expect(distributionSummary([], [])).toBe('Aucun rendement de trade.');
  });
});
