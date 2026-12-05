'use client';

import { Activity, FunctionSquare, Plus } from 'lucide-react';

import {
  type BuiltInIndicatorKind,
  INDICATOR_KINDS,
  MAX_INDICATORS,
} from '@/entities/indicator';
import { useHydratedStore } from '@/shared/lib/store';
import { Button, Drawer, IconTile } from '@/shared/ui';

import { useIndicatorStore } from '../model/indicator-store';
import { IndicatorLayerEditor } from './indicator-layer-editor';

const BUILT_IN: readonly BuiltInIndicatorKind[] = [
  'sma',
  'ema',
  'bollinger',
  'rsi',
];

export interface FormulaOption {
  readonly id: string;
  readonly name: string;
}

interface IndicatorsDrawerProps {
  readonly open: boolean;
  readonly onClose: () => void;
  /** The user's custom formula widgets, offered as indicators. */
  readonly formulas: readonly FormulaOption[];
  /** Per layer id: why it cannot be drawn. */
  readonly problems: Readonly<Record<string, string>>;
}

/** Adds, tunes and removes the indicator layers of the price chart. */
export function IndicatorsDrawer({
  open,
  onClose,
  formulas,
  problems,
}: IndicatorsDrawerProps) {
  const layers = useHydratedStore(
    useIndicatorStore,
    (state) => state.indicators,
    []
  );
  const add = useIndicatorStore((state) => state.add);
  const addFormula = useIndicatorStore((state) => state.addFormula);
  const update = useIndicatorStore((state) => state.update);
  const remove = useIndicatorStore((state) => state.remove);
  const full = layers.length >= MAX_INDICATORS;
  const placedFormulas = new Set(
    layers.flatMap((layer) =>
      layer.kind === 'formula' ? [layer.widgetId] : []
    )
  );

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title="Indicateurs"
      description="Calculés sur les bougies du backtest, superposés au graphique de prix."
      icon={<IconTile icon={<Activity />} tone="brand" />}
    >
      <div className="flex flex-col gap-5">
        <section
          aria-labelledby="qs-indicators-add"
          className="flex flex-col gap-2"
        >
          <h3
            id="qs-indicators-add"
            className="m-0 text-[12px] font-semibold uppercase tracking-[0.06em] text-fg-3"
          >
            Ajouter
          </h3>
          <ul className="m-0 grid list-none gap-1.5 p-0">
            {BUILT_IN.map((kind) => (
              <li
                key={kind}
                className="flex items-center gap-3 rounded-xl border border-line bg-surface px-3 py-2"
              >
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="text-[13px] font-medium text-fg">
                    {INDICATOR_KINDS[kind].label}
                  </span>
                  <span className="text-[11.5px] text-fg-3">
                    {INDICATOR_KINDS[kind].description}
                  </span>
                </span>
                <Button
                  size="sm"
                  leadingIcon={<Plus size={13} />}
                  disabled={full}
                  aria-label={`Ajouter : ${INDICATOR_KINDS[kind].label}`}
                  onClick={() => add(kind)}
                >
                  Ajouter
                </Button>
              </li>
            ))}
          </ul>
          {formulas.length > 0 ? (
            <>
              <h4 className="m-0 mt-2 flex items-center gap-1.5 text-[12px] font-medium text-fg-2">
                <FunctionSquare aria-hidden="true" size={13} />
                Mes formules
              </h4>
              <ul className="m-0 grid list-none gap-1.5 p-0">
                {formulas.map((formula) => {
                  const placed = placedFormulas.has(formula.id);
                  return (
                    <li
                      key={formula.id}
                      className="flex items-center gap-3 rounded-xl border border-line bg-surface px-3 py-2"
                    >
                      <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-fg">
                        {formula.name}
                      </span>
                      <Button
                        size="sm"
                        leadingIcon={placed ? undefined : <Plus size={13} />}
                        disabled={placed || full}
                        aria-label={
                          placed
                            ? `${formula.name} est déjà sur le graphique`
                            : `Ajouter la formule ${formula.name}`
                        }
                        onClick={() => addFormula(formula.id, formula.name)}
                      >
                        {placed ? 'Sur le graphique' : 'Ajouter'}
                      </Button>
                    </li>
                  );
                })}
              </ul>
            </>
          ) : null}
          {full ? (
            <p className="m-0 text-[11.5px] text-fg-3">
              {MAX_INDICATORS} indicateurs au plus : retires-en un pour en
              ajouter.
            </p>
          ) : null}
        </section>

        <section
          aria-labelledby="qs-indicators-layers"
          className="flex flex-col gap-2"
        >
          <h3
            id="qs-indicators-layers"
            className="m-0 text-[12px] font-semibold uppercase tracking-[0.06em] text-fg-3"
          >
            Sur le graphique
          </h3>
          {layers.length === 0 ? (
            <p className="m-0 text-[12.5px] text-fg-3">
              Aucun indicateur pour l’instant.
            </p>
          ) : (
            <ul className="m-0 flex list-none flex-col gap-2 p-0">
              {layers.map((layer) => (
                <IndicatorLayerEditor
                  key={layer.id}
                  layer={layer}
                  problem={problems[layer.id]}
                  onChange={(patch) => update(layer.id, patch)}
                  onRemove={() => remove(layer.id)}
                />
              ))}
            </ul>
          )}
        </section>
      </div>
    </Drawer>
  );
}
