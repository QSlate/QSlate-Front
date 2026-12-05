import { describe, expect, it } from 'vitest';

import {
  computeCurve,
  diagnoseFormula,
  FORMULA_EXAMPLES,
  FormulaError,
  lineColumnAt,
} from '../model/formula-preview';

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

describe('formula diagnostics', () => {
  it('accepts a valid formula', () => {
    expect(diagnoseFormula('(high - low) / close * 100')).toBeNull();
  });

  it.each([
    ['high - lowx', 'Champ inconnu « lowx »', 7, 11],
    ['high ^ low', 'Caractère inattendu « ^ »', 5, 6],
    ['(high - low', 'Une parenthèse fermante manque.', 11, 12],
    ['high - low)', 'Parenthèse fermante en trop.', 10, 11],
    ['high -', 'Formule incomplète', 6, 7],
    ['high low', '« low » inattendu : un opérateur manque avant.', 5, 8],
    ['   ', 'Écris une formule', 0, 0],
  ])('locates the problem in %j', (source, message, start, end) => {
    const problem = diagnoseFormula(source);
    expect(problem).toBeInstanceOf(FormulaError);
    expect(problem?.message).toContain(message);
    expect([problem?.start, problem?.end]).toEqual([start, end]);
  });

  it('turns offsets into editor lines and columns', () => {
    expect(lineColumnAt('high', 0)).toEqual({ line: 1, column: 1 });
    expect(lineColumnAt('high\n- lowx', 7)).toEqual({ line: 2, column: 3 });
  });
});
