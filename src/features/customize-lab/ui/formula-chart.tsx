'use client';

import { useState } from 'react';

import type { Curve } from '../model/formula-preview';

const number = new Intl.NumberFormat('fr-FR', { maximumSignificantDigits: 6 });
const date = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'UTC',
});

interface FormulaChartProps {
  readonly points: Curve;
  /** Plain closing prices shown before the formula is tested. */
  readonly reference?: boolean | undefined;
  /** Id of the text summarising the curve (data view). */
  readonly describedBy?: string | undefined;
}

export function FormulaChart({
  points,
  reference = false,
  describedBy,
}: FormulaChartProps) {
  const stroke = reference ? 'var(--fg-2)' : 'var(--a1)';
  const [cursor, setCursor] = useState<number | null>(null);
  const last = points.length - 1;
  const index = Math.min(last, cursor ?? last);
  const selected = points[index];
  if (!selected) return null;
  const values = points.map((point) => point.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const x = (i: number) => (last ? 3 + (294 * i) / last : 150);
  const y = (value: number) =>
    max === min ? 57 : 106 - ((value - min) / (max - min)) * 98;
  return (
    <figure className="m-0 flex h-full min-h-[150px] flex-col gap-2">
      <figcaption className="flex flex-wrap items-baseline justify-between gap-x-2">
        <strong className="font-mono text-xl font-medium tabular-nums text-fg">
          {number.format(selected.value)}
        </strong>
        <span className="font-mono text-[10px] text-fg-2">
          {date.format(selected.time * 1000)} UTC
        </span>
      </figcaption>
      <div
        className="relative min-h-[82px] flex-1 rounded-sm focus-within:outline-2 focus-within:outline-brand"
        onPointerMove={(event) => {
          const rect = event.currentTarget.getBoundingClientRect();
          setCursor(
            Math.max(
              0,
              Math.min(
                last,
                Math.round(((event.clientX - rect.left) * last) / rect.width)
              )
            )
          );
        }}
        onPointerLeave={() => setCursor(null)}
      >
        <svg
          viewBox="0 0 300 114"
          preserveAspectRatio="none"
          role="img"
          aria-describedby={describedBy}
          aria-label={`${reference ? 'Cours de clôture' : 'Courbe'} de ${points.length} valeurs, minimum ${number.format(min)}, maximum ${number.format(max)}`}
          className="absolute inset-0 size-full"
        >
          {[8, 57, 106].map((level) => (
            <line
              key={level}
              x1="0"
              x2="300"
              y1={level}
              y2={level}
              stroke="var(--line)"
              vectorEffect="non-scaling-stroke"
            />
          ))}
          <polyline
            points={points
              .map((point, i) => `${x(i)},${y(point.value)}`)
              .join(' ')}
            fill="none"
            stroke={stroke}
            strokeWidth="2"
            vectorEffect="non-scaling-stroke"
            strokeLinejoin="round"
          />
          <line
            x1={x(index)}
            x2={x(index)}
            y1="0"
            y2="114"
            stroke="var(--fg-3)"
            strokeDasharray="3 4"
            vectorEffect="non-scaling-stroke"
          />
          <circle cx={x(index)} cy={y(selected.value)} r="3" fill={stroke} />
        </svg>
        <input
          type="range"
          min="0"
          max={last}
          value={index}
          onChange={(e) => setCursor(Number(e.target.value))}
          onBlur={() => setCursor(null)}
          aria-label="Explorer les valeurs de la courbe"
          aria-valuetext={`${date.format(selected.time * 1000)} UTC, ${number.format(selected.value)}`}
          className="absolute inset-0 size-full cursor-crosshair opacity-0"
        />
      </div>
      <div className="flex justify-between font-mono text-[10px] text-fg-2">
        <span>Min. {number.format(min)}</span>
        <span>Max. {number.format(max)}</span>
      </div>
    </figure>
  );
}
