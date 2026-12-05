'use client';

import { useMemo } from 'react';

import type { Candle } from '@/entities/dataset';
import {
  computeBuiltIn,
  type IndicatorConfig,
  indicatorLabel,
  type IndicatorLine,
  type IndicatorPane,
  type IndicatorStyle,
  paneOf,
} from '@/entities/indicator';
import { useIndicatorStore } from '@/features/chart-indicators';
import { computeCurve, useCustomWidgetSources } from '@/features/customize-lab';
import { useHydratedStore } from '@/shared/lib/store';

/** A visible indicator layer, computed on the chart's candles. */
export interface RenderedIndicator extends IndicatorStyle {
  readonly id: string;
  readonly label: string;
  readonly pane: IndicatorPane;
  readonly lines: readonly IndicatorLine[];
}

export interface PriceIndicators {
  readonly layers: readonly IndicatorConfig[];
  /** Visible layers that could be computed, in drawing order. */
  readonly rendered: readonly RenderedIndicator[];
  /** Per layer id: why it is not drawn. */
  readonly problems: Readonly<Record<string, string>>;
}

const NO_LAYERS: readonly IndicatorConfig[] = [];

const FORMULA_UNSUPPORTED =
  'Cette formule sort de l’aperçu local (champs OHLCV, nombres et + − × /) : elle ne peut pas être tracée.';
const FORMULA_MISSING = 'Formule introuvable : elle a peut-être été supprimée.';

/**
 * Indicator layers of the price chart, computed on its candles. Built-ins
 * use the closes; custom formula widgets reuse the formula preview, so no
 * user code runs in the browser.
 */
export function usePriceIndicators(
  candles: readonly Candle[]
): PriceIndicators {
  const layers = useHydratedStore(
    useIndicatorStore,
    (state) => state.indicators,
    NO_LAYERS
  );
  const formulaIds = useMemo(
    () =>
      layers.flatMap((layer) =>
        layer.kind === 'formula' ? [layer.widgetId] : []
      ),
    [layers]
  );
  const sources = useCustomWidgetSources(formulaIds);

  return useMemo(() => {
    const rendered: RenderedIndicator[] = [];
    const problems: Record<string, string> = {};
    for (const layer of layers) {
      let lines: readonly IndicatorLine[] | null = null;
      if (layer.kind === 'formula') {
        const widget = sources.widgets.get(layer.widgetId);
        const index = formulaIds.indexOf(layer.widgetId);
        if (!widget) {
          if (sources.failed.has(index)) problems[layer.id] = FORMULA_MISSING;
          continue;
        }
        try {
          lines = [
            {
              key: `${layer.id}:value`,
              label: layer.name,
              points: computeCurve(widget.source, candles),
              secondary: false,
            },
          ];
        } catch {
          problems[layer.id] = FORMULA_UNSUPPORTED;
          continue;
        }
      } else {
        lines = computeBuiltIn(layer, candles);
      }
      if (!layer.visible) continue;
      rendered.push({
        id: layer.id,
        label: indicatorLabel(layer),
        pane: paneOf(layer),
        color: layer.color,
        lineStyle: layer.lineStyle,
        lineWidth: layer.lineWidth,
        lines,
      });
    }
    return { layers, rendered, problems };
  }, [layers, sources, formulaIds, candles]);
}
