'use client';

import { useRunDatasets } from '@/entities/dataset';
import { type CustomWidget } from '@/shared/api';

import { computeCurve, type Curve } from '../model/formula-preview';
import { useFormulaData } from '../model/use-formula-data';
import { FormulaChart } from './formula-chart';

export function CustomWidgetCurve({
  widget,
}: {
  readonly widget: CustomWidget;
}) {
  const datasets = useRunDatasets();
  const datasetId = widget.configuration.dataset_id;
  const dataset = datasetId
    ? datasets.data?.find((item) => item.id === datasetId)
    : datasets.data?.[0];
  const { bars, pending, error } = useFormulaData(dataset ?? null);
  let points: Curve | undefined;
  let message = 'Aucune donnée pour cette formule.';
  if (widget.language !== 'python')
    message = 'Cette formule nécessite un résultat du sandbox.';
  else if (pending || datasets.isLoading) message = 'Chargement des données…';
  else if (error || datasets.isError) message = 'Données indisponibles.';
  else if (bars?.length) {
    try {
      points = computeCurve(widget.source, bars);
    } catch {
      message = 'Cette formule nécessite un résultat du sandbox.';
    }
  }
  if (points) return <FormulaChart points={points} />;
  return (
    <p className="grid h-full place-items-center text-center text-xs text-fg-2">
      {message}
    </p>
  );
}
