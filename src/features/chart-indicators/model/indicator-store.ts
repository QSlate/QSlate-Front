'use client';

import { create } from 'zustand';
import { devtools, persist } from 'zustand/middleware';

import {
  type BuiltInIndicatorKind,
  createFormulaIndicator,
  createIndicator,
  type IndicatorConfig,
  MAX_INDICATORS,
  nextColor,
  sanitizeIndicators,
} from '@/entities/indicator';

export const INDICATOR_STORAGE_KEY = 'qslate_chart_indicators';
const INDICATOR_STORAGE_VERSION = 1;

/** Fields any layer may change (kind and identity stay). */
export type IndicatorPatch = Partial<
  Pick<IndicatorConfig, 'visible' | 'color' | 'lineStyle' | 'lineWidth'>
> & {
  readonly period?: number;
  readonly deviations?: number;
  readonly pane?: 'price' | 'separate';
};

export interface IndicatorState {
  readonly indicators: readonly IndicatorConfig[];
}

export interface IndicatorActions {
  readonly add: (kind: BuiltInIndicatorKind) => void;
  readonly addFormula: (widgetId: string, name: string) => void;
  readonly update: (id: string, patch: IndicatorPatch) => void;
  readonly remove: (id: string) => void;
  /** Drops the layers drawing a custom widget (deleted definition). */
  readonly removeFormula: (widgetId: string) => void;
  readonly reset: () => void;
}

export type IndicatorStore = IndicatorState & IndicatorActions;

function applyPatch(
  layer: IndicatorConfig,
  patch: IndicatorPatch
): IndicatorConfig {
  const { period, deviations, pane, ...style } = patch;
  switch (layer.kind) {
    case 'formula':
      return { ...layer, ...style, ...(pane ? { pane } : {}) };
    case 'bollinger':
      return {
        ...layer,
        ...style,
        ...(period !== undefined ? { period } : {}),
        ...(deviations !== undefined ? { deviations } : {}),
      };
    default:
      return {
        ...layer,
        ...style,
        ...(period !== undefined ? { period } : {}),
      };
  }
}

/**
 * Indicator layers of the price chart, kept on this device: they are a
 * display preference, not part of a backtest.
 */
export const useIndicatorStore = create<IndicatorStore>()(
  devtools(
    persist<IndicatorStore, [['zustand/devtools', never]], [], IndicatorState>(
      (set) => ({
        indicators: [],
        add: (kind) =>
          set(
            (state) =>
              state.indicators.length >= MAX_INDICATORS
                ? state
                : {
                    indicators: [
                      ...state.indicators,
                      createIndicator(kind, nextColor(state.indicators)),
                    ],
                  },
            false,
            'indicators/add'
          ),
        addFormula: (widgetId, name) =>
          set(
            (state) =>
              state.indicators.length >= MAX_INDICATORS ||
              state.indicators.some(
                (layer) =>
                  layer.kind === 'formula' && layer.widgetId === widgetId
              )
                ? state
                : {
                    indicators: [
                      ...state.indicators,
                      createFormulaIndicator(
                        widgetId,
                        name,
                        nextColor(state.indicators)
                      ),
                    ],
                  },
            false,
            'indicators/addFormula'
          ),
        update: (id, patch) =>
          set(
            (state) => ({
              indicators: state.indicators.map((layer) =>
                layer.id === id ? applyPatch(layer, patch) : layer
              ),
            }),
            false,
            'indicators/update'
          ),
        remove: (id) =>
          set(
            (state) => ({
              indicators: state.indicators.filter((layer) => layer.id !== id),
            }),
            false,
            'indicators/remove'
          ),
        removeFormula: (widgetId) =>
          set(
            (state) => ({
              indicators: state.indicators.filter(
                (layer) =>
                  layer.kind !== 'formula' || layer.widgetId !== widgetId
              ),
            }),
            false,
            'indicators/removeFormula'
          ),
        reset: () => set({ indicators: [] }, false, 'indicators/reset'),
      }),
      {
        name: INDICATOR_STORAGE_KEY,
        version: INDICATOR_STORAGE_VERSION,
        partialize: ({ indicators }) => ({ indicators }),
        migrate: (persisted) => ({
          indicators: sanitizeIndicators(
            typeof persisted === 'object' && persisted !== null
              ? Reflect.get(persisted, 'indicators')
              : []
          ),
        }),
        merge: (persisted, current) => ({
          ...current,
          indicators: sanitizeIndicators(
            typeof persisted === 'object' && persisted !== null
              ? Reflect.get(persisted, 'indicators')
              : []
          ),
        }),
      }
    ),
    { name: 'QSlateIndicatorStore' }
  )
);
