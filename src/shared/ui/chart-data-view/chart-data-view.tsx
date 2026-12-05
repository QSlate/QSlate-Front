'use client';

import { type ReactNode, useId, useState } from 'react';

import { cn } from '@/shared/lib/class-names';

import { ChartDataTable } from '../chart-data-table';
import { SegmentedControl } from '../segmented-control';

type ViewMode = 'chart' | 'data';

const VIEW_OPTIONS = [
  { value: 'chart', label: 'Graphique' },
  { value: 'data', label: 'Données' },
] as const;

export interface ChartTable {
  readonly caption: string;
  readonly headers: readonly string[];
  readonly rows: readonly (readonly ReactNode[])[];
}

interface ChartDataViewProps {
  /** Name of the chart, used by the view switch. */
  readonly label: string;
  /** One-sentence reading of the chart, linked to it. */
  readonly summary: string;
  readonly table: ChartTable;
  /** Legend or controls shown before the view switch. */
  readonly toolbar?: ReactNode | undefined;
  /** The chart; `describedBy` is the id of the summary. */
  readonly children: (describedBy: string) => ReactNode;
  readonly className?: string | undefined;
}

/**
 * A chart and its data table. In "Graphique" the table is hidden for screen
 * readers and the summary describes the drawing; "Données" shows the same
 * figures on screen.
 */
export function ChartDataView({
  label,
  summary,
  table,
  toolbar,
  children,
  className,
}: ChartDataViewProps) {
  const [mode, setMode] = useState<ViewMode>('chart');
  const summaryId = useId();

  return (
    <div className={cn('flex h-full min-h-0 flex-col gap-2', className)}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11.5px] text-fg-3">
        {toolbar}
        <SegmentedControl
          label={`Affichage : ${label}`}
          options={VIEW_OPTIONS}
          value={mode}
          onValueChange={setMode}
          size="sm"
          className="ml-auto"
        />
      </div>
      {mode === 'chart' ? (
        <>
          <div className="relative min-h-0 flex-1">{children(summaryId)}</div>
          <ChartDataTable {...table} summary={summary} summaryId={summaryId} />
        </>
      ) : (
        <ChartDataTable
          {...table}
          summary={summary}
          summaryId={summaryId}
          visible
        />
      )}
    </div>
  );
}
