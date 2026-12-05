import type { Curve } from './formula-preview';

const NUMBER = new Intl.NumberFormat('fr-FR', { maximumSignificantDigits: 6 });
const MOMENT = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'UTC',
});

export function formatFormulaValue(value: number): string {
  return NUMBER.format(value);
}

/** "18 mars 2025, 14:00 UTC" */
export function formatFormulaMoment(seconds: number): string {
  return `${MOMENT.format(seconds * 1_000)} UTC`;
}

/**
 * One-sentence reading of a formula curve for screen readers and the data
 * view: range of the candles, last value, extremes and when they occur.
 */
export function formulaSummary(points: Curve, datasetLabel: string): string {
  const first = points[0];
  const last = points[points.length - 1];
  if (!first || !last) return `Aucune valeur sur ${datasetLabel}.`;
  let low = first;
  let high = first;
  for (const point of points) {
    if (point.value < low.value) low = point;
    if (point.value > high.value) high = point;
  }
  return (
    `${points.length} valeur${points.length > 1 ? 's' : ''} sur ${datasetLabel}, ` +
    `du ${formatFormulaMoment(first.time)} au ${formatFormulaMoment(last.time)}. ` +
    `Dernière : ${formatFormulaValue(last.value)}. ` +
    `Plus bas : ${formatFormulaValue(low.value)} le ${formatFormulaMoment(low.time)}. ` +
    `Plus haut : ${formatFormulaValue(high.value)} le ${formatFormulaMoment(high.time)}.`
  );
}

/** Rows of the data view: one per candle, newest first. */
export function formulaRows(points: Curve): readonly (readonly string[])[] {
  return [...points]
    .reverse()
    .map((point) => [
      formatFormulaMoment(point.time),
      formatFormulaValue(point.value),
    ]);
}
