import { bollinger, ema, type IndicatorPoint, rsi, sma } from './math';

export type BuiltInIndicatorKind = 'sma' | 'ema' | 'bollinger' | 'rsi';
export type IndicatorKind = BuiltInIndicatorKind | 'formula';
export type IndicatorPane = 'price' | 'separate';
export type IndicatorLineStyle = 'solid' | 'dashed';
export type IndicatorLineWidth = 1 | 2 | 3;

/** Line colors offered for indicators (never the gain/loss colors). */
export const INDICATOR_COLORS = [
  { value: '#22d3ee', label: 'Cyan' },
  { value: '#a78bfa', label: 'Violet' },
  { value: '#fbbf24', label: 'Ambre' },
  { value: '#f472b6', label: 'Rose' },
  { value: '#a3e635', label: 'Citron vert' },
  { value: '#e2e8f0', label: 'Gris clair' },
] as const;
export type IndicatorColor = (typeof INDICATOR_COLORS)[number]['value'];

export interface IndicatorStyle {
  readonly color: IndicatorColor;
  readonly lineStyle: IndicatorLineStyle;
  readonly lineWidth: IndicatorLineWidth;
}

interface IndicatorBase extends IndicatorStyle {
  /** Stable id of this layer (several SMAs can coexist). */
  readonly id: string;
  readonly visible: boolean;
}

export type IndicatorConfig =
  | (IndicatorBase & {
      readonly kind: 'sma' | 'ema' | 'rsi';
      readonly period: number;
    })
  | (IndicatorBase & {
      readonly kind: 'bollinger';
      readonly period: number;
      readonly deviations: number;
    })
  | (IndicatorBase & {
      readonly kind: 'formula';
      /** Custom widget whose formula is computed on the candles. */
      readonly widgetId: string;
      readonly name: string;
      readonly pane: IndicatorPane;
    });

export interface IndicatorKindInfo {
  readonly label: string;
  readonly description: string;
}

export const INDICATOR_KINDS: Readonly<
  Record<BuiltInIndicatorKind, IndicatorKindInfo>
> = {
  sma: {
    label: 'Moyenne mobile simple',
    description: 'Moyenne des clôtures sur la période : la tendance lissée.',
  },
  ema: {
    label: 'Moyenne mobile exponentielle',
    description:
      'Moyenne qui donne plus de poids aux dernières clôtures : réagit plus vite.',
  },
  bollinger: {
    label: 'Bandes de Bollinger',
    description:
      'Moyenne entourée de deux bandes à ± n écarts-types : la volatilité.',
  },
  rsi: {
    label: 'RSI',
    description:
      'Force relative de 0 à 100 : au-dessus de 70 suracheté, sous 30 survendu.',
  },
};

/** Bounds of the editable parameters. */
export const PERIOD_RANGE = { min: 2, max: 500 } as const;
export const DEVIATIONS_RANGE = { min: 0.5, max: 5 } as const;

export function isValidPeriod(value: number): boolean {
  return (
    Number.isInteger(value) &&
    value >= PERIOD_RANGE.min &&
    value <= PERIOD_RANGE.max
  );
}

export function isValidDeviations(value: number): boolean {
  return (
    Number.isFinite(value) &&
    value >= DEVIATIONS_RANGE.min &&
    value <= DEVIATIONS_RANGE.max
  );
}

/** Where a configured indicator is drawn. */
export function paneOf(config: IndicatorConfig): IndicatorPane {
  if (config.kind === 'formula') return config.pane;
  return config.kind === 'rsi' ? 'separate' : 'price';
}

/** Short name shown in the legend: "SMA 20", "Bollinger 20 · 2". */
export function indicatorLabel(config: IndicatorConfig): string {
  switch (config.kind) {
    case 'sma':
      return `SMA ${config.period}`;
    case 'ema':
      return `EMA ${config.period}`;
    case 'rsi':
      return `RSI ${config.period}`;
    case 'bollinger':
      return `Bollinger ${config.period} · ${String(config.deviations).replace('.', ',')}`;
    case 'formula':
      return config.name;
  }
}

/** One drawn line of an indicator (Bollinger has three). */
export interface IndicatorLine {
  /** Unique across the chart: `${indicator id}:${line}`. */
  readonly key: string;
  readonly label: string;
  readonly points: readonly IndicatorPoint[];
  /** Bollinger bands are drawn thinner and fainter than their middle. */
  readonly secondary: boolean;
}

interface Bar {
  readonly time: number;
  readonly close: number;
}

/** Lines of a built-in indicator on the given candles. */
export function computeBuiltIn(
  config: Exclude<IndicatorConfig, { kind: 'formula' }>,
  bars: readonly Bar[]
): readonly IndicatorLine[] {
  const label = indicatorLabel(config);
  const line = (
    name: string,
    points: readonly IndicatorPoint[],
    secondary = false
  ): IndicatorLine => ({
    key: `${config.id}:${name}`,
    label: name === 'value' ? label : `${label} ${name}`,
    points,
    secondary,
  });
  switch (config.kind) {
    case 'sma':
      return [line('value', sma(bars, config.period))];
    case 'ema':
      return [line('value', ema(bars, config.period))];
    case 'rsi':
      return [line('value', rsi(bars, config.period))];
    case 'bollinger': {
      const bands = bollinger(bars, config.period, config.deviations);
      return [
        line('value', bands.middle),
        line('haute', bands.upper, true),
        line('basse', bands.lower, true),
      ];
    }
  }
}

let sequence = 0;

/** Default layer for a newly added indicator. */
export function createIndicator(
  kind: BuiltInIndicatorKind,
  color: IndicatorColor
): IndicatorConfig {
  sequence += 1;
  const base = {
    id: `${kind}-${Date.now().toString(36)}-${sequence}`,
    visible: true,
    color,
    lineStyle: 'solid' as const,
    lineWidth: 2 as const,
  };
  switch (kind) {
    case 'sma':
      return { ...base, kind, period: 20 };
    case 'ema':
      return { ...base, kind, period: 50 };
    case 'rsi':
      return { ...base, kind, period: 14 };
    case 'bollinger':
      return { ...base, kind, period: 20, deviations: 2 };
  }
}

/** Layer that draws a custom formula widget, in its own pane by default. */
export function createFormulaIndicator(
  widgetId: string,
  name: string,
  color: IndicatorColor
): IndicatorConfig {
  sequence += 1;
  return {
    id: `formula-${Date.now().toString(36)}-${sequence}`,
    kind: 'formula',
    widgetId,
    name,
    pane: 'separate',
    visible: true,
    color,
    lineStyle: 'solid',
    lineWidth: 2,
  };
}

/** First palette color not used yet, so new layers stay distinguishable. */
export function nextColor(used: readonly IndicatorConfig[]): IndicatorColor {
  const taken = new Set(used.map((config) => config.color));
  return (
    INDICATOR_COLORS.find((color) => !taken.has(color.value))?.value ??
    INDICATOR_COLORS[used.length % INDICATOR_COLORS.length]?.value ??
    '#22d3ee'
  );
}
