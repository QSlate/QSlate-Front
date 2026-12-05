import type {
  EquityPoint,
  HistogramBin,
  MonthlyReturn,
} from '@/entities/backtest';
import type { Candle } from '@/entities/dataset';

import {
  formatDay,
  formatPercent,
  formatPrice,
  formatUsd,
  MONTH_LABELS,
} from './format';

/*
 * One-sentence readings of the result charts, linked to them with
 * aria-describedby. Words replace arrows and colors ("en hausse de"), so a
 * screen reader says the direction plainly.
 */

function change(from: number, to: number): string {
  if (from === 0) return '';
  const pct = ((to - from) / Math.abs(from)) * 100;
  if (pct === 0) return ', sans variation';
  return `, en ${pct > 0 ? 'hausse' : 'baisse'} de ${formatPercent(Math.abs(pct))}`;
}

function extremes<T extends object | number>(
  items: readonly T[],
  value: (item: T) => number
): { readonly high: T; readonly low: T } | null {
  const [first] = items;
  if (first === undefined) return null;
  let high = first;
  let low = first;
  for (const item of items) {
    if (value(item) > value(high)) high = item;
    if (value(item) < value(low)) low = item;
  }
  return { high, low };
}

function plural(count: number, word: string): string {
  return `${count} ${word}${count > 1 ? 's' : ''}`;
}

/** "nov. 2024": lower case, as the name sits inside a sentence. */
function monthName(month: MonthlyReturn): string {
  return `${MONTH_LABELS[month.month]?.toLowerCase() ?? ''} ${month.year}`;
}

function signed(value: number): string {
  if (value > 0) return `+${formatPercent(value)}`;
  if (value < 0) return `−${formatPercent(Math.abs(value))}`;
  return formatPercent(0);
}

export function capitalSummary(equity: readonly EquityPoint[]): string {
  const first = equity[0];
  const last = equity[equity.length - 1];
  const range = extremes(equity, (point) => point.equity);
  if (!first || !last || !range) return 'Aucune donnée de capital.';
  return (
    `Le capital passe de ${formatUsd(first.equity)} le ${formatDay(first.time)} ` +
    `à ${formatUsd(last.equity)} le ${formatDay(last.time)}${change(first.equity, last.equity)}. ` +
    `Plus haut : ${formatUsd(range.high.equity)} le ${formatDay(range.high.time)}. ` +
    `Plus bas : ${formatUsd(range.low.equity)} le ${formatDay(range.low.time)}.`
  );
}

export function drawdownSummary(equity: readonly EquityPoint[]): string {
  const range = extremes(equity, (point) => point.drawdownPct);
  if (!range || range.low.drawdownPct === 0)
    return 'Le capital ne baisse jamais sous son précédent sommet.';
  const below = equity.filter((point) => point.drawdownPct < 0).length;
  const share = Math.round((below / equity.length) * 100);
  return (
    `Pire baisse : ${formatPercent(Math.abs(range.low.drawdownPct))} sous le précédent sommet, ` +
    `le ${formatDay(range.low.time)}. Le capital est sous un sommet ${share} % du temps.`
  );
}

/** `partial`: the last month, still running at the replay cursor. */
export function monthlySummary(
  months: readonly MonthlyReturn[],
  partial: MonthlyReturn | null = null
): string {
  const range = extremes(months, (month) => month.returnPct);
  if (!range) return 'Aucun mois complet.';
  const positive = months.filter((month) => month.returnPct > 0).length;
  const negative = months.filter((month) => month.returnPct < 0).length;
  return (
    `${months.length} mois : ${positive} en hausse, ${negative} en baisse. ` +
    `Meilleur mois : ${monthName(range.high)} (${signed(range.high.returnPct)}). ` +
    `Pire mois : ${monthName(range.low)} (${signed(range.low.returnPct)}).` +
    (partial ? ` ${capitalize(monthName(partial))} est en cours.` : '')
  );
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function priceSummary(candles: readonly Candle[]): string {
  const first = candles[0];
  const last = candles[candles.length - 1];
  if (!first || !last) return 'Aucune bougie.';
  const high = extremes(candles, (candle) => candle.high)?.high ?? first;
  const low = extremes(candles, (candle) => candle.low)?.low ?? first;
  return (
    `${plural(candles.length, 'bougie')} du ${formatDay(first.time)} au ${formatDay(last.time)}. ` +
    `Clôture de ${formatPrice(first.close)} à ${formatPrice(last.close)}${change(first.close, last.close)}. ` +
    `Plus haut : ${formatPrice(high.high)} le ${formatDay(high.time)}. ` +
    `Plus bas : ${formatPrice(low.low)} le ${formatDay(low.time)}.`
  );
}

export function distributionSummary(
  returns: readonly number[],
  bins: readonly HistogramBin[]
): string {
  const range = extremes(returns, (value) => value);
  if (!range) return 'Aucun rendement de trade.';
  const winners = returns.filter((value) => value > 0).length;
  const losers = returns.filter((value) => value < 0).length;
  const busiest = extremes(bins, (bin) => bin.count)?.high;
  return (
    `${plural(returns.length, 'trade')} : ${plural(winners, 'gagnant')}, ${plural(losers, 'perdant')}. ` +
    `Meilleur : ${signed(range.high)}, pire : ${signed(range.low)}.` +
    (busiest
      ? ` Tranche la plus fréquente : ${signed(busiest.from)} à ${signed(busiest.to)} (${busiest.count}).`
      : '')
  );
}
