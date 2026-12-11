import {
  PageSizes,
  PDFDocument,
  type PDFFont,
  type PDFPage,
  rgb,
  StandardFonts,
} from 'pdf-lib';

import {
  type BacktestResult,
  computeMonthlyReturns,
  type EquityPoint,
  type Trade,
} from '@/entities/backtest';
import type { BacktestRunInput } from '@/shared/api';

export interface ReportData {
  readonly result: BacktestResult;
  readonly input: BacktestRunInput;
}

const INK = rgb(0.08, 0.14, 0.21);
const MUTED = rgb(0.29, 0.34, 0.4);
const LINE = rgb(0.82, 0.85, 0.88);
const BLUE = rgb(0.1, 0.32, 0.62);
const LEFT = 40;
const RIGHT = 555;
const MONTHS = [
  'Jan',
  'Fév',
  'Mar',
  'Avr',
  'Mai',
  'Juin',
  'Juil',
  'Aoû',
  'Sep',
  'Oct',
  'Nov',
  'Déc',
];
const number = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 });
const ratio = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 3 });
const date = new Intl.DateTimeFormat('fr-FR', { timeZone: 'UTC' });

function format(value: number | null, suffix = '') {
  return value === null
    ? 'n.d.'
    : number.format(value).replaceAll('\u202f', ' ') + suffix;
}

// The engine's Sharpe uses trade P&L divided by initial capital. The common
// positive capital factor cancels in the zero-target Sortino ratio.
export function tradeSortino(
  trades: readonly Trade[],
  expectedCount: number | null
): number | null {
  if (
    !trades.length ||
    (expectedCount !== null && trades.length !== expectedCount)
  )
    return null;
  let sum = 0;
  let downsideSquares = 0;
  for (const { pnlUsd } of trades) {
    if (pnlUsd === null) return null;
    sum += pnlUsd;
    downsideSquares += Math.min(0, pnlUsd) ** 2;
  }
  return downsideSquares > 0
    ? sum / Math.sqrt(trades.length * downsideSquares)
    : null;
}

function rule(page: PDFPage, y: number) {
  page.drawLine({
    start: { x: LEFT, y },
    end: { x: RIGHT, y },
    color: LINE,
    thickness: 0.6,
  });
}

function equityChart(
  page: PDFPage,
  equity: readonly EquityPoint[],
  font: PDFFont
) {
  if (!equity.length) {
    page.drawText('Aucune observation de capital.', {
      x: LEFT,
      y: 385,
      size: 10,
      font,
      color: MUTED,
    });
    return;
  }
  const left = LEFT + 60;
  const width = RIGHT - left;
  const top = 495;
  const height = 136;
  let low = equity[0].equity;
  let high = low;
  for (const point of equity) {
    low = Math.min(low, point.equity);
    high = Math.max(high, point.equity);
  }
  const first = equity[0].time;
  const last = equity[equity.length - 1].time;
  const span = high - low;
  for (const fraction of span ? [0, 0.5, 1] : [0.5]) {
    const y = top - height * fraction;
    page.drawText(format(high - span * fraction), {
      x: LEFT,
      y: y - 3,
      size: 8,
      font,
      color: MUTED,
    });
    page.drawLine({
      start: { x: left, y },
      end: { x: RIGHT, y },
      thickness: 0.5,
      color: LINE,
    });
  }
  if (equity.length === 1)
    page.drawCircle({ x: left, y: top - height / 2, size: 2, color: BLUE });
  else {
    const path = equity
      .map(({ time, equity: value }, i) => {
        const x = (width * (time - first)) / (last - first || 1);
        const y = height * (span ? (high - value) / span : 0.5);
        return `${i === 0 ? 'M' : 'L'}${x.toFixed(2)} ${y.toFixed(2)}`;
      })
      .join(' ');
    page.drawSvgPath(path, {
      x: left,
      y: top,
      borderWidth: 1.2,
      borderColor: BLUE,
    });
  }
  const endDate = date.format(last * 1000);
  page.drawText(date.format(first * 1000), {
    x: left,
    y: top - height - 17,
    size: 9,
    font,
    color: MUTED,
  });
  page.drawText(endDate, {
    x: RIGHT - font.widthOfTextAtSize(endDate, 9),
    y: top - height - 17,
    size: 9,
    font,
    color: MUTED,
  });
}

export async function createReportPdf({
  result,
  input,
}: ReportData): Promise<Blob> {
  const doc = await PDFDocument.create();
  doc.setTitle('Rapport de performance du backtest');
  doc.setAuthor('QSlate');
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  let page = doc.addPage(PageSizes.A4);
  const text = (
    value: string,
    x: number,
    y: number,
    size = 10,
    font = regular,
    color = INK
  ) => page.drawText(value, { x, y, size, font, color });

  text('QSlate  /  Lab', LEFT, 799, 12, bold, BLUE);
  text('Rapport de performance', LEFT, 761, 26, bold);
  text('Backtest  ' + result.id, LEFT, 735, 10);
  text('Stratégie  ' + input.strategy_id, LEFT, 716, 9, regular, MUTED);
  text('Données  ' + input.dataset_id, LEFT, 702, 9, regular, MUTED);
  rule(page, 685);

  const m = result.metrics;
  const sortino = tradeSortino(result.trades, m.totalTrades);
  const stats = [
    ['Rendement net', format(m.returnPct, ' %')],
    ['Capital final', format(m.finalCapital, ' USD')],
    ['Repli maximal', format(m.maxDrawdownPct, ' %')],
    ['Ratio de Sharpe', m.sharpe === null ? 'n.d.' : ratio.format(m.sharpe)],
    ['Ratio de Sortino', sortino === null ? 'n.d.' : ratio.format(sortino)],
    ['Trades clôturés', format(m.totalTrades)],
  ];
  stats.forEach(([label, value], i) => {
    const x = LEFT + (i % 3) * 173;
    const y = 660 - Math.floor(i / 3) * 49;
    text(label, x, y, 9, regular, MUTED);
    text(value, x, y - 21, 16, bold);
  });
  rule(page, 572);
  text('Courbe de capital', LEFT, 542, 16, bold);
  text(
    'Valeur du portefeuille en USD (dates UTC)',
    LEFT,
    524,
    9,
    regular,
    MUTED
  );
  equityChart(page, result.equity, regular);

  const monthly = computeMonthlyReturns(result.equity);
  const years = [...new Set(monthly.map((row) => row.year))];
  let y = 300;
  function tableHeader() {
    text('Rendements mensuels (%)', LEFT, y, 16, bold);
    y -= 27;
    text('Année', LEFT, y, 9, bold);
    MONTHS.forEach((month, i) => text(month, LEFT + 48 + i * 39, y, 9, bold));
    y -= 9;
    rule(page, y);
  }
  tableHeader();
  if (!years.length)
    text(
      'Aucun rendement mensuel disponible.',
      LEFT,
      y - 20,
      10,
      regular,
      MUTED
    );
  for (const year of years) {
    if (y < 133) {
      page = doc.addPage(PageSizes.A4);
      y = 778;
      tableHeader();
    }
    y -= 18;
    text(String(year), LEFT, y, 10, bold);
    for (let month = 0; month < 12; month++) {
      const entry = monthly.find(
        (row) => row.year === year && row.month === month
      );
      const value = entry ? format(entry.returnPct) : '—';
      const size = Math.min(8.5, 35 / regular.widthOfTextAtSize(value, 1));
      text(value, LEFT + 48 + month * 39, y, size, regular);
    }
    y -= 8;
    rule(page, y);
  }
  text(
    'Sharpe fourni par le moteur. Sortino par trade, cible 0 %, sans annualisation.',
    LEFT,
    84,
    9,
    regular,
    MUTED
  );
  text(
    'n.d. : ratio ou mesure indisponible. Tiret : mois sans observation.',
    LEFT,
    69,
    9,
    regular,
    MUTED
  );
  for (const [i, sheet] of doc.getPages().entries()) {
    rule(sheet, 48);
    sheet.drawText(`QSlate Lab   |   ${result.id}`, {
      x: LEFT,
      y: 31,
      size: 8,
      font: regular,
      color: MUTED,
    });
    sheet.drawText(`${i + 1} / ${doc.getPageCount()}`, {
      x: RIGHT - 28,
      y: 31,
      size: 8,
      font: regular,
      color: MUTED,
    });
  }
  return new Blob([new Uint8Array(await doc.save())], {
    type: 'application/pdf',
  });
}
