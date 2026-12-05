'use client';

import { create } from 'zustand';
import { devtools, persist } from 'zustand/middleware';

import type { IndicatorPane } from '@/entities/indicator';

export const FORMULA_DRAFT_STORAGE_KEY = 'qslate_formula_draft';
const FORMULA_DRAFT_STORAGE_VERSION = 1;
const MAX_SOURCE_LENGTH = 4096;

/** Formula shown in a new editor. */
export const DEFAULT_FORMULA = 'high - low';

export interface FormulaDraftState {
  /** Text in the editor. */
  readonly source: string;
  /** Last formula run: the curve and the price chart show this one. */
  readonly applied: string | null;
  /** Draw the applied formula on the price chart. */
  readonly onChart: boolean;
  readonly pane: IndicatorPane;
}

export interface FormulaDraftActions {
  readonly edit: (source: string) => void;
  readonly run: () => void;
  /** Back to the last run formula, or the default one. */
  readonly revert: () => void;
  readonly setOnChart: (onChart: boolean) => void;
  readonly setPane: (pane: IndicatorPane) => void;
}

export type FormulaDraftStore = FormulaDraftState & FormulaDraftActions;

const INITIAL: FormulaDraftState = {
  source: DEFAULT_FORMULA,
  applied: null,
  onChart: true,
  pane: 'separate',
};

function sanitize(value: unknown): FormulaDraftState {
  if (typeof value !== 'object' || value === null) return INITIAL;
  const source = Reflect.get(value, 'source');
  const applied = Reflect.get(value, 'applied');
  const onChart = Reflect.get(value, 'onChart');
  const pane = Reflect.get(value, 'pane');
  return {
    source:
      typeof source === 'string'
        ? source.slice(0, MAX_SOURCE_LENGTH)
        : INITIAL.source,
    applied:
      typeof applied === 'string' ? applied.slice(0, MAX_SOURCE_LENGTH) : null,
    onChart: typeof onChart === 'boolean' ? onChart : INITIAL.onChart,
    pane: pane === 'price' || pane === 'separate' ? pane : INITIAL.pane,
  };
}

/**
 * The formula being written in the "Éditeur de formule" widget. It is
 * shared with the price chart, which draws the last run formula, and kept
 * on this device until it is saved as a widget.
 */
export const useFormulaDraftStore = create<FormulaDraftStore>()(
  devtools(
    persist<
      FormulaDraftStore,
      [['zustand/devtools', never]],
      [],
      FormulaDraftState
    >(
      (set) => ({
        ...INITIAL,
        edit: (source) =>
          set(
            { source: source.slice(0, MAX_SOURCE_LENGTH) },
            false,
            'formulaDraft/edit'
          ),
        run: () =>
          set(
            (state) => ({ applied: state.source }),
            false,
            'formulaDraft/run'
          ),
        revert: () =>
          set(
            (state) => ({ source: state.applied ?? DEFAULT_FORMULA }),
            false,
            'formulaDraft/revert'
          ),
        setOnChart: (onChart) =>
          set({ onChart }, false, 'formulaDraft/setOnChart'),
        setPane: (pane) => set({ pane }, false, 'formulaDraft/setPane'),
      }),
      {
        name: FORMULA_DRAFT_STORAGE_KEY,
        version: FORMULA_DRAFT_STORAGE_VERSION,
        partialize: ({ source, applied, onChart, pane }) => ({
          source,
          applied,
          onChart,
          pane,
        }),
        migrate: (persisted) => sanitize(persisted),
        merge: (persisted, current) => ({ ...current, ...sanitize(persisted) }),
      }
    ),
    { name: 'QSlateFormulaDraftStore' }
  )
);
