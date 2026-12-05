import type { ReactNode } from 'react';

import { cn } from '@/shared/lib/class-names';

export interface ChartDataTableProps {
  /** Names the region and the table. */
  readonly caption: string;
  readonly headers: readonly string[];
  /** One entry per row; the first cell is the row header (date, bucket). */
  readonly rows: readonly (readonly ReactNode[])[];
  /** One-sentence reading of the chart (range, extremes, trend). */
  readonly summary?: string | undefined;
  /** Id of the summary, for the chart's `aria-describedby`. */
  readonly summaryId?: string | undefined;
  /** Shows the table on screen (data view) instead of only to screen readers. */
  readonly visible?: boolean | undefined;
  readonly className?: string | undefined;
}

/**
 * Semantic counterpart of a canvas or SVG chart. Hidden, it gives screen
 * readers the figures behind the drawing; visible, it is the chart's data
 * view for keyboard and low-vision users.
 */
export function ChartDataTable({
  caption,
  headers,
  rows,
  summary,
  summaryId,
  visible = false,
  className,
}: ChartDataTableProps) {
  return (
    <div
      role="region"
      aria-label={caption}
      className={cn(
        visible
          ? 'flex min-h-0 flex-1 flex-col gap-2 overflow-hidden'
          : 'sr-only',
        className
      )}
    >
      {summary ? (
        <p id={summaryId} className="m-0 text-[12px] text-fg-2">
          {summary}
        </p>
      ) : null}
      <div
        // A scrollable region must be reachable with the keyboard.
        tabIndex={visible ? 0 : undefined}
        className={cn(
          visible &&
            'min-h-0 flex-1 overflow-auto rounded-lg border border-line outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand'
        )}
      >
        <table
          className={cn(
            visible && 'w-full border-collapse text-[12px] tabular-nums'
          )}
        >
          <caption className={cn(visible && 'sr-only')}>{caption}</caption>
          <thead>
            <tr>
              {headers.map((header, index) => (
                <th
                  key={header}
                  scope="col"
                  className={cn(
                    visible &&
                      'sticky top-0 border-b border-line bg-surface px-2.5 py-1.5 text-[11px] font-medium text-fg-3',
                    visible && (index === 0 ? 'text-left' : 'text-right')
                  )}
                >
                  {header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, rowIndex) => {
              const [head, ...cells] = row;
              return (
                <tr
                  key={rowIndex}
                  className={cn(
                    visible && 'border-b border-[var(--line-2)] last:border-0'
                  )}
                >
                  <th
                    scope="row"
                    className={cn(
                      visible &&
                        'whitespace-nowrap px-2.5 py-1.5 text-left font-medium text-fg-2'
                    )}
                  >
                    {head}
                  </th>
                  {cells.map((cell, cellIndex) => (
                    <td
                      key={cellIndex}
                      className={cn(
                        visible &&
                          'whitespace-nowrap px-2.5 py-1.5 text-right font-mono text-fg'
                      )}
                    >
                      {cell}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
