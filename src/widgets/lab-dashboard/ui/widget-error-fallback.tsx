'use client';

import { RotateCcw, TriangleAlert } from 'lucide-react';

import { Button } from '@/shared/ui';

interface WidgetErrorFallbackProps {
  readonly title: string;
  readonly onRetry: () => void;
}

/**
 * Shown in place of a widget whose content crashed: the card keeps its
 * header (so it can still be moved or removed) and its neighbours keep
 * working.
 */
export function WidgetErrorFallback({
  title,
  onRetry,
}: WidgetErrorFallbackProps) {
  return (
    <div
      role="alert"
      className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 p-4 text-center"
    >
      <span
        aria-hidden="true"
        className="mb-0.5 grid size-[38px] place-items-center rounded-xl border border-dashed border-warn/50 bg-warn-soft text-warn [&_svg]:size-4"
      >
        <TriangleAlert />
      </span>
      <b className="text-[12.5px] font-semibold text-fg">
        « {title} » a rencontré une erreur
      </b>
      <span className="max-w-[280px] text-[11.5px] text-fg-3">
        Les autres widgets continuent de fonctionner. Réessaie, ou retire ce
        widget en mode personnalisation.
      </span>
      <Button
        size="sm"
        leadingIcon={<RotateCcw size={13} />}
        onClick={onRetry}
        className="mt-1.5"
      >
        Réessayer
      </Button>
    </div>
  );
}
