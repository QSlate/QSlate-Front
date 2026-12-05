import type { Candle } from '@/entities/dataset';

export const FORMULA_EXAMPLES = [
  {
    name: 'Amplitude',
    source: 'high - low',
    description: 'Écart entre le plus haut et le plus bas de chaque bougie.',
  },
  {
    name: 'Variation (%)',
    source: '(close - open) / open * 100',
    description: 'Variation en pourcentage entre l’ouverture et la clôture.',
  },
] as const;

type PriceField = Exclude<keyof Candle, 'time'>;
const FIELDS: readonly PriceField[] = [
  'open',
  'high',
  'low',
  'close',
  'volume',
];
type Expression = (bar: Candle) => number;

/** A bounded arithmetic subset of Python. No user code is executed by the browser. */
function compileFormula(source: string): Expression {
  const invalid = () =>
    new Error(
      'L’aperçu local accepte les champs OHLCV, les nombres, les parenthèses et les opérateurs + − × /.'
    );
  if (source.length > 4096) throw invalid();
  const input = source.trim();
  const token =
    /\s*(\d+(?:\.\d*)?(?:[eE][+-]?\d+)?|\.\d+|[a-zA-Z_]+|[()+*/-])/gy;
  const tokens: string[] = [];
  while (token.lastIndex < input.length) {
    const match = token.exec(input);
    if (!match?.[1] || tokens.length >= 256) throw invalid();
    tokens.push(match[1]);
  }
  let index = 0;
  function atom(): Expression {
    const next = tokens[index++];
    if (next === '+' || next === '-') {
      const operand = atom();
      return (bar) => (next === '-' ? -operand(bar) : operand(bar));
    }
    if (next === '(') {
      const nested = sum();
      if (tokens[index++] !== ')') throw invalid();
      return nested;
    }
    const field = FIELDS.find((name) => name === next);
    if (field) return (bar) => bar[field];
    if (!next || !Number.isFinite(Number(next))) throw invalid();
    const number = Number(next);
    return () => number;
  }
  function product(): Expression {
    let expression = atom();
    while (tokens[index] === '*' || tokens[index] === '/') {
      const op = tokens[index++];
      const left = expression;
      const right = atom();
      expression = (bar) =>
        op === '*' ? left(bar) * right(bar) : left(bar) / right(bar);
    }
    return expression;
  }
  function sum(): Expression {
    let expression = product();
    while (tokens[index] === '+' || tokens[index] === '-') {
      const op = tokens[index++];
      const left = expression;
      const right = product();
      expression = (bar) =>
        op === '+' ? left(bar) + right(bar) : left(bar) - right(bar);
    }
    return expression;
  }
  const expression = sum();
  if (index !== tokens.length) throw invalid();
  return expression;
}

export function computeCurve(source: string, candles: readonly Candle[]) {
  const expression = compileFormula(source);
  return candles.map((bar) => {
    const value = expression(bar);
    if (!Number.isFinite(value))
      throw new Error(
        'La formule produit une valeur non finie. Vérifie les divisions par zéro.'
      );
    return { time: bar.time, value };
  });
}
export type Curve = ReturnType<typeof computeCurve>;
