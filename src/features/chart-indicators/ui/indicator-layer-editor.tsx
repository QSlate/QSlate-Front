'use client';

import { Trash2 } from 'lucide-react';
import { useId, useState } from 'react';

import {
  DEVIATIONS_RANGE,
  INDICATOR_COLORS,
  type IndicatorConfig,
  indicatorLabel,
  type IndicatorLineStyle,
  isValidDeviations,
  isValidPeriod,
  PERIOD_RANGE,
} from '@/entities/indicator';
import { IconButton, NumberInput, SegmentedControl, Switch } from '@/shared/ui';

import type { IndicatorPatch } from '../model/indicator-store';

const STYLE_OPTIONS = [
  { value: 'solid', label: 'Continu' },
  { value: 'dashed', label: 'Pointillé' },
] as const;

const WIDTH_OPTIONS = [
  { value: '1', label: '1' },
  { value: '2', label: '2' },
  { value: '3', label: '3' },
] as const;

const PANE_OPTIONS = [
  { value: 'separate', label: 'Panneau séparé' },
  { value: 'price', label: 'Sur le prix' },
] as const;

interface IndicatorLayerEditorProps {
  readonly layer: IndicatorConfig;
  /** Why the layer cannot be drawn (formula outside the local preview). */
  readonly problem?: string | undefined;
  readonly onChange: (patch: IndicatorPatch) => void;
  readonly onRemove: () => void;
}

/** Settings of one indicator layer of the price chart. */
export function IndicatorLayerEditor({
  layer,
  problem,
  onChange,
  onRemove,
}: IndicatorLayerEditorProps) {
  const label = indicatorLabel(layer);
  const periodId = useId();
  const deviationsId = useId();
  const periodErrorId = useId();
  const colorGroup = useId();
  // Drafts let the user type "1" on the way to "14" without losing it.
  const [period, setPeriod] = useState<number | null>(
    layer.kind === 'formula' ? null : layer.period
  );
  const [deviations, setDeviations] = useState<number | null>(
    layer.kind === 'bollinger' ? layer.deviations : null
  );
  const periodValid = period !== null && isValidPeriod(period);
  const deviationsValid = deviations !== null && isValidDeviations(deviations);

  return (
    <li className="flex flex-col gap-3 rounded-xl border border-line bg-sunken p-3">
      <div className="flex items-center gap-2.5">
        <span
          aria-hidden="true"
          className="h-[3px] w-4 shrink-0 rounded-full"
          // The swatch shows the layer's own color.
          style={{ backgroundColor: layer.color }}
        />
        <span className="min-w-0 flex-1 truncate text-[13px] font-semibold text-fg">
          {label}
        </span>
        <Switch
          checked={layer.visible}
          onCheckedChange={(visible) => onChange({ visible })}
          aria-label={`Afficher ${label}`}
        />
        <IconButton
          icon={<Trash2 size={14} />}
          label={`Retirer ${label}`}
          size="sm"
          onClick={onRemove}
        />
      </div>

      {problem ? (
        <p role="alert" className="m-0 text-[11.5px] text-warn">
          {problem}
        </p>
      ) : null}

      {layer.kind === 'formula' ? (
        <div className="flex items-center justify-between gap-3 text-[12px] text-fg-2">
          Affichage
          <SegmentedControl
            label={`Emplacement de ${label}`}
            options={PANE_OPTIONS}
            value={layer.pane}
            onValueChange={(pane) => onChange({ pane })}
            size="sm"
          />
        </div>
      ) : (
        <div className="flex flex-wrap items-start gap-3">
          <div className="flex flex-col gap-1">
            <label htmlFor={periodId} className="text-[12px] text-fg-2">
              Période<span className="sr-only"> de {label}</span>
            </label>
            <NumberInput
              id={periodId}
              value={period}
              min={PERIOD_RANGE.min}
              max={PERIOD_RANGE.max}
              step={1}
              invalid={!periodValid}
              aria-describedby={periodValid ? undefined : periodErrorId}
              frameClassName="w-[110px]"
              suffix="bougies"
              onValueChange={(next) => {
                setPeriod(next);
                if (next !== null && isValidPeriod(next))
                  onChange({ period: next });
              }}
            />
            {periodValid ? null : (
              <span id={periodErrorId} className="text-[11px] text-loss">
                Entier de {PERIOD_RANGE.min} à {PERIOD_RANGE.max}.
              </span>
            )}
          </div>
          {layer.kind === 'bollinger' ? (
            <div className="flex flex-col gap-1">
              <label htmlFor={deviationsId} className="text-[12px] text-fg-2">
                Écarts-types<span className="sr-only"> de {label}</span>
              </label>
              <NumberInput
                id={deviationsId}
                value={deviations}
                min={DEVIATIONS_RANGE.min}
                max={DEVIATIONS_RANGE.max}
                step={0.5}
                invalid={!deviationsValid}
                frameClassName="w-[90px]"
                onValueChange={(next) => {
                  setDeviations(next);
                  if (next !== null && isValidDeviations(next))
                    onChange({ deviations: next });
                }}
              />
            </div>
          ) : null}
        </div>
      )}

      <fieldset className="m-0 flex flex-wrap items-center gap-1.5 border-0 p-0">
        <legend className="sr-only">Couleur de {label}</legend>
        {INDICATOR_COLORS.map((color) => (
          <label key={color.value} className="cursor-pointer">
            <input
              type="radio"
              name={colorGroup}
              value={color.value}
              checked={color.value === layer.color}
              onChange={() => onChange({ color: color.value })}
              aria-label={color.label}
              className="peer sr-only"
            />
            <span
              aria-hidden="true"
              className="grid size-6 place-items-center rounded-full border-2 border-transparent peer-checked:border-fg peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand"
            >
              <span
                className="size-4 rounded-full"
                // Swatch of the palette color it selects.
                style={{ backgroundColor: color.value }}
              />
            </span>
          </label>
        ))}
      </fieldset>

      <div className="flex flex-wrap items-center gap-2">
        <SegmentedControl
          label={`Trait de ${label}`}
          options={STYLE_OPTIONS}
          value={layer.lineStyle}
          onValueChange={(lineStyle: IndicatorLineStyle) =>
            onChange({ lineStyle })
          }
          size="sm"
        />
        <SegmentedControl
          label={`Épaisseur de ${label}`}
          options={WIDTH_OPTIONS}
          value={String(layer.lineWidth)}
          onValueChange={(value) => {
            if (value === '1') onChange({ lineWidth: 1 });
            else if (value === '2') onChange({ lineWidth: 2 });
            else if (value === '3') onChange({ lineWidth: 3 });
          }}
          size="sm"
          mono
        />
      </div>
    </li>
  );
}
