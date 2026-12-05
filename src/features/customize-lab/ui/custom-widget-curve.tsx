'use client';

import { formatDatasetLabel, useRunDatasets } from '@/entities/dataset';
import { type CustomWidget } from '@/shared/api';
import { ChartDataView } from '@/shared/ui';

import { computeCurve, type Curve } from '../model/formula-preview';
import { formulaRows, formulaSummary } from '../model/formula-summary';
import { useFormulaData } from '../model/use-formula-data';
import { FormulaChart } from './formula-chart';

/**
 * Curve of a custom formula widget on the dashboard, with the same
 * "Graphique / Données" view and linked summary as the result charts.
 */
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
  if (points && dataset) {
    const label = formatDatasetLabel(dataset);
    return (
      <ChartDataView
        label={widget.name}
        summary={formulaSummary(points, label)}
        table={{
          caption: `Valeurs de ${widget.name} sur ${label}, de la plus récente à la plus ancienne`,
          headers: ['Bougie', 'Valeur'],
          rows: formulaRows(points),
        }}
        toolbar={
          <span className="min-w-0 truncate font-mono text-[11px] text-fg-3">
            {widget.source}
          </span>
        }
      >
        {(describedBy) => (
          <FormulaChart points={points} describedBy={describedBy} />
        )}
      </ChartDataView>
    );
  }
  return (
    <p className="grid h-full place-items-center text-center text-xs text-fg-2">
      {message}
    </p>
  );
}
