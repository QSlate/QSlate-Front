import {
  INDICATOR_COLORS,
  type IndicatorColor,
  type IndicatorConfig,
  type IndicatorLineStyle,
  type IndicatorLineWidth,
  type IndicatorPane,
  isValidDeviations,
  isValidPeriod,
} from './indicator';

/** Layers kept at most on one chart. */
export const MAX_INDICATORS = 12;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isColor(value: unknown): value is IndicatorColor {
  return INDICATOR_COLORS.some((color) => color.value === value);
}

function isLineStyle(value: unknown): value is IndicatorLineStyle {
  return value === 'solid' || value === 'dashed';
}

function isLineWidth(value: unknown): value is IndicatorLineWidth {
  return value === 1 || value === 2 || value === 3;
}

function isPane(value: unknown): value is IndicatorPane {
  return value === 'price' || value === 'separate';
}

function sanitizeOne(value: unknown): IndicatorConfig | null {
  if (!isRecord(value) || typeof value.id !== 'string' || value.id === '')
    return null;
  const base = {
    id: value.id,
    visible: value.visible !== false,
    color: isColor(value.color) ? value.color : INDICATOR_COLORS[0].value,
    lineStyle: isLineStyle(value.lineStyle) ? value.lineStyle : 'solid',
    lineWidth: isLineWidth(value.lineWidth) ? value.lineWidth : 2,
  } as const;
  const period = typeof value.period === 'number' ? value.period : NaN;
  switch (value.kind) {
    case 'sma':
    case 'ema':
    case 'rsi':
      return isValidPeriod(period)
        ? { ...base, kind: value.kind, period }
        : null;
    case 'bollinger': {
      const deviations =
        typeof value.deviations === 'number' ? value.deviations : NaN;
      return isValidPeriod(period) && isValidDeviations(deviations)
        ? { ...base, kind: 'bollinger', period, deviations }
        : null;
    }
    case 'formula':
      return typeof value.widgetId === 'string' &&
        value.widgetId !== '' &&
        typeof value.name === 'string'
        ? {
            ...base,
            kind: 'formula',
            widgetId: value.widgetId,
            name: value.name.slice(0, 150),
            pane: isPane(value.pane) ? value.pane : 'separate',
          }
        : null;
    default:
      return null;
  }
}

/** Valid layers of a stored list; anything malformed is dropped. */
export function sanitizeIndicators(value: unknown): IndicatorConfig[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const layers: IndicatorConfig[] = [];
  for (const item of value) {
    const layer = sanitizeOne(item);
    if (!layer || seen.has(layer.id)) continue;
    seen.add(layer.id);
    layers.push(layer);
    if (layers.length === MAX_INDICATORS) break;
  }
  return layers;
}
