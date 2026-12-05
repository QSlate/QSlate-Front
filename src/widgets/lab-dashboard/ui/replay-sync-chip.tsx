'use client';

import { History, X } from 'lucide-react';

import { useReplayCursorStore } from '@/entities/backtest';
import { cn, FOCUS_RING } from '@/shared/lib/class-names';

const MOMENT = new Intl.DateTimeFormat('fr-FR', {
  day: '2-digit',
  month: 'short',
  year: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'UTC',
});

/**
 * Header chip of a widget that follows the replay: the moment shown, and
 * a button that leaves the replay (every widget shows the whole run again).
 */
export function ReplaySyncChip() {
  const time = useReplayCursorStore((state) => state.cursor?.time ?? null);
  const leave = useReplayCursorStore((state) => state.leave);
  if (time === null) return null;
  const moment = MOMENT.format(time * 1_000);

  return (
    <span
      title={`Replay : ${moment}`}
      className="inline-flex h-6 shrink-0 items-center gap-1 rounded-full border border-brand-line bg-brand-soft pl-1.5 pr-0.5 text-[11px] font-medium text-brand @[320px]:pl-2"
    >
      <History aria-hidden="true" size={12} />
      {/* Narrow cards (KPIs) keep only the icon: the title must stay legible. */}
      <span className="sr-only @[320px]:not-sr-only">Replay</span>
      <span className="sr-only">, ce widget montre le {moment}</span>
      <span aria-hidden="true" className="hidden font-mono @[440px]:inline">
        · {moment}
      </span>
      <button
        type="button"
        aria-label="Quitter le replay"
        title="Quitter le replay"
        onClick={leave}
        className={cn(
          FOCUS_RING,
          'grid size-5 cursor-pointer place-items-center rounded-full border-0 bg-transparent text-brand hover:bg-brand/15'
        )}
      >
        <X size={12} aria-hidden="true" />
      </button>
    </span>
  );
}
