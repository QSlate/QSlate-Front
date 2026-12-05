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

const MAX_SOURCE_LENGTH = 4096;
const MAX_TOKENS = 256;
const SUPPORTED =
  'L’aperçu local accepte les champs OHLCV, les nombres, les parenthèses et les opérateurs + − × /.';

/** A formula the local preview cannot read, with where it stops (offsets). */
export class FormulaError extends Error {
  constructor(
    message: string,
    readonly start: number,
    readonly end: number
  ) {
    super(message);
    this.name = 'FormulaError';
  }
}

interface Token {
  readonly text: string;
  readonly start: number;
  readonly end: number;
}

function tokenize(source: string): Token[] {
  const pattern =
    /\s*(\d+(?:\.\d*)?(?:[eE][+-]?\d+)?|\.\d+|[a-zA-Z_]\w*|[()+*/-])/gy;
  const tokens: Token[] = [];
  while (pattern.lastIndex < source.length) {
    const from = pattern.lastIndex;
    if (source.slice(from).trim() === '') break;
    const match = pattern.exec(source);
    const text = match?.[1];
    if (!match || !text) {
      const at = from + (source.slice(from).search(/\S/u) || 0);
      throw new FormulaError(
        `Caractère inattendu « ${source.charAt(at)} ». ${SUPPORTED}`,
        at,
        at + 1
      );
    }
    const end = match.index + match[0].length;
    if (tokens.length >= MAX_TOKENS)
      throw new FormulaError(
        `Formule trop longue : ${MAX_TOKENS} éléments au plus.`,
        end - text.length,
        end
      );
    tokens.push({ text, start: end - text.length, end });
  }
  return tokens;
}

/** A bounded arithmetic subset of Python. No user code is executed by the browser. */
function compileFormula(source: string): Expression {
  if (source.length > MAX_SOURCE_LENGTH)
    throw new FormulaError(
      `Formule trop longue : ${MAX_SOURCE_LENGTH} caractères au plus.`,
      MAX_SOURCE_LENGTH,
      source.length
    );
  const tokens = tokenize(source);
  if (tokens.length === 0)
    throw new FormulaError('Écris une formule, par exemple high - low.', 0, 0);
  const sourceEnd = tokens[tokens.length - 1]?.end ?? 0;
  let index = 0;
  const unexpected = (token: Token | undefined, message: string) =>
    token
      ? new FormulaError(message, token.start, token.end)
      : new FormulaError(message, sourceEnd, sourceEnd + 1);

  function atom(): Expression {
    const token = tokens[index++];
    const next = token?.text;
    if (next === '+' || next === '-') {
      const operand = atom();
      return (bar) => (next === '-' ? -operand(bar) : operand(bar));
    }
    if (next === '(') {
      const nested = sum();
      const closing = tokens[index++];
      if (closing?.text !== ')')
        throw unexpected(
          closing,
          closing
            ? `« ${closing.text} » inattendu : une parenthèse fermante manque.`
            : 'Une parenthèse fermante manque.'
        );
      return nested;
    }
    if (!token || next === undefined)
      throw unexpected(undefined, 'Formule incomplète : il manque une valeur.');
    const field = FIELDS.find((name) => name === next);
    if (field) return (bar) => bar[field];
    if (/^[a-zA-Z_]/u.test(next))
      throw unexpected(
        token,
        `Champ inconnu « ${next} » : utilise open, high, low, close ou volume.`
      );
    const number = Number(next);
    if (!Number.isFinite(number))
      throw unexpected(token, `« ${next} » n’est pas une valeur. ${SUPPORTED}`);
    return () => number;
  }
  function product(): Expression {
    let expression = atom();
    while (tokens[index]?.text === '*' || tokens[index]?.text === '/') {
      const op = tokens[index++]?.text;
      const left = expression;
      const right = atom();
      expression = (bar) =>
        op === '*' ? left(bar) * right(bar) : left(bar) / right(bar);
    }
    return expression;
  }
  function sum(): Expression {
    let expression = product();
    while (tokens[index]?.text === '+' || tokens[index]?.text === '-') {
      const op = tokens[index++]?.text;
      const left = expression;
      const right = product();
      expression = (bar) =>
        op === '+' ? left(bar) + right(bar) : left(bar) - right(bar);
    }
    return expression;
  }
  const expression = sum();
  const extra = tokens[index];
  if (extra)
    throw unexpected(
      extra,
      extra.text === ')'
        ? 'Parenthèse fermante en trop.'
        : `« ${extra.text} » inattendu : un opérateur manque avant.`
    );
  return expression;
}

/** Why `source` cannot be previewed, or null when it can. */
export function diagnoseFormula(source: string): FormulaError | null {
  try {
    compileFormula(source);
    return null;
  } catch (error) {
    return error instanceof FormulaError
      ? error
      : new FormulaError(SUPPORTED, 0, source.length);
  }
}

/** 1-based line and column of an offset, as editors count them. */
export function lineColumnAt(
  source: string,
  offset: number
): { readonly line: number; readonly column: number } {
  const before = source.slice(0, Math.max(0, offset)).split('\n');
  return {
    line: before.length,
    column: (before[before.length - 1]?.length ?? 0) + 1,
  };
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
