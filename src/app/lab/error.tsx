'use client';

import { RotateCcw, TriangleAlert } from 'lucide-react';
import Link from 'next/link';

import { Button, buttonClassName } from '@/shared/ui';

interface LabErrorProps {
  readonly error: Error & { readonly digest?: string };
  readonly reset: () => void;
}

/**
 * Fallback of a /lab page that crashed while rendering. The rail, the
 * backtest state and the risk warning (in the layout) stay in place.
 */
export default function LabError({ error, reset }: LabErrorProps) {
  return (
    <div
      role="alert"
      className="m-auto flex max-w-[440px] flex-col items-center gap-2 px-6 py-16 text-center"
    >
      <span
        aria-hidden="true"
        className="mb-1 grid size-11 place-items-center rounded-2xl border border-dashed border-warn/50 bg-warn-soft text-warn"
      >
        <TriangleAlert size={18} />
      </span>
      <h1 className="m-0 text-[17px] font-semibold tracking-[-0.01em] text-fg">
        Cette page n&apos;a pas pu s&apos;afficher
      </h1>
      <p className="m-0 text-[13px] text-fg-2">
        Une erreur inattendue l&apos;a interrompue. Tes stratégies, données et
        résultats ne sont pas touchés.
      </p>
      {error.digest ? (
        <p className="m-0 font-mono text-[11px] text-fg-3">
          Référence : {error.digest}
        </p>
      ) : null}
      <div className="mt-3 flex gap-2">
        <Button
          variant="primary"
          leadingIcon={<RotateCcw size={14} />}
          onClick={reset}
        >
          Réessayer
        </Button>
        <Link href="/lab" className={buttonClassName('secondary', 'md')}>
          Retour au Lab
        </Link>
      </div>
    </div>
  );
}
