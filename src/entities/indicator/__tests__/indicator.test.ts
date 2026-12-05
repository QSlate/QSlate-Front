import { describe, expect, it } from 'vitest';

import {
  computeBuiltIn,
  createFormulaIndicator,
  createIndicator,
  INDICATOR_COLORS,
  indicatorLabel,
  MAX_INDICATORS,
  nextColor,
  paneOf,
  sanitizeIndicators,
} from '..';

const CYAN = INDICATOR_COLORS[0].value;

describe('indicator model', () => {
  it('names layers and places them', () => {
    const sma = createIndicator('sma', CYAN);
    const bands = createIndicator('bollinger', CYAN);
    const rsi = createIndicator('rsi', CYAN);
    const formula = createFormulaIndicator('w1', 'Amplitude', CYAN);

    expect(indicatorLabel(sma)).toBe('SMA 20');
    expect(indicatorLabel(bands)).toBe('Bollinger 20 · 2');
    expect(indicatorLabel(rsi)).toBe('RSI 14');
    expect(indicatorLabel(formula)).toBe('Amplitude');
    expect([sma, bands, rsi, formula].map(paneOf)).toEqual([
      'price',
      'price',
      'separate',
      'separate',
    ]);
    expect(new Set([sma.id, bands.id, rsi.id, formula.id]).size).toBe(4);
  });

  it('gives Bollinger three lines with keys unique to the layer', () => {
    const bands = createIndicator('bollinger', CYAN);
    const bars = Array.from({ length: 25 }, (_, index) => ({
      time: index,
      close: 100 + (index % 3),
    }));
    if (bands.kind === 'formula') throw new Error('built-in expected');
    const lines = computeBuiltIn(bands, bars);

    expect(lines.map((line) => line.label)).toEqual([
      'Bollinger 20 · 2',
      'Bollinger 20 · 2 haute',
      'Bollinger 20 · 2 basse',
    ]);
    expect(lines.map((line) => line.secondary)).toEqual([false, true, true]);
    expect(lines.every((line) => line.key.startsWith(`${bands.id}:`))).toBe(
      true
    );
    expect(lines[0]?.points).toHaveLength(6);
  });

  it('picks the first free color, then cycles', () => {
    const first = createIndicator('sma', CYAN);
    expect(nextColor([])).toBe(CYAN);
    expect(nextColor([first])).toBe(INDICATOR_COLORS[1].value);
    const all = INDICATOR_COLORS.map((color) =>
      createIndicator('ema', color.value)
    );
    expect(nextColor(all)).toBe(INDICATOR_COLORS[0].value);
  });
});

describe('sanitizeIndicators', () => {
  it('keeps valid layers and repairs their style', () => {
    expect(
      sanitizeIndicators([
        { id: 'a', kind: 'sma', period: 50, color: '#bad', lineWidth: 9 },
        {
          id: 'b',
          kind: 'formula',
          widgetId: 'w',
          name: 'Ampli',
          pane: 'price',
          visible: false,
          lineStyle: 'dashed',
        },
      ])
    ).toEqual([
      {
        id: 'a',
        kind: 'sma',
        period: 50,
        visible: true,
        color: CYAN,
        lineStyle: 'solid',
        lineWidth: 2,
      },
      {
        id: 'b',
        kind: 'formula',
        widgetId: 'w',
        name: 'Ampli',
        pane: 'price',
        visible: false,
        color: CYAN,
        lineStyle: 'dashed',
        lineWidth: 2,
      },
    ]);
  });

  it('drops malformed, out-of-range and duplicate layers', () => {
    expect(
      sanitizeIndicators([
        null,
        { id: 'x', kind: 'macd', period: 12 },
        { id: 'p', kind: 'rsi', period: 1 },
        { id: 'd', kind: 'bollinger', period: 20, deviations: 9 },
        { id: 'f', kind: 'formula', name: 'No widget' },
        { id: 'ok', kind: 'ema', period: 9 },
        { id: 'ok', kind: 'ema', period: 21 },
      ]).map((layer) => layer.id)
    ).toEqual(['ok']);
    expect(sanitizeIndicators('nope')).toEqual([]);
  });

  it('keeps at most the allowed number of layers', () => {
    const many = Array.from({ length: MAX_INDICATORS + 3 }, (_, index) => ({
      id: `l${index}`,
      kind: 'sma',
      period: 10,
    }));
    expect(sanitizeIndicators(many)).toHaveLength(MAX_INDICATORS);
  });
});
