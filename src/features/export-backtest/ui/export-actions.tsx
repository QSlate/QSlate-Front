'use client';

import {
  useIsMutating,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query';

import { useAuthStore } from '@/entities/user';
import { Button } from '@/shared/ui';

import { downloadFile } from '../model/download';
import { performancePdf, ReportError } from '../model/performance-pdf';
import { tradesCsv } from '../model/trades-csv';

interface ExportActionsProps {
  readonly runId: string;
  readonly notify: (
    message: string,
    type: 'info' | 'success' | 'error'
  ) => void;
}

interface ExportButtonProps extends ExportActionsProps {
  readonly format: 'csv' | 'pdf';
}

function ExportButton({ runId, format, notify }: ExportButtonProps) {
  const queryClient = useQueryClient();
  const mutationKey = ['backtest-export', runId, format] as const;
  const pending = useIsMutating({ mutationKey }) > 0;
  const label =
    format === 'csv'
      ? 'Télécharger les trades (CSV)'
      : 'Exporter le rapport (PDF)';
  const { mutate } = useMutation({
    mutationKey,
    // The mutation belongs to the run, so it survives navigation within the Lab.
    mutationFn: async () => {
      const session = new AbortController();
      const signal = AbortSignal.any([
        session.signal,
        AbortSignal.timeout(15 * 60_000),
      ]);
      const unsubscribe = useAuthStore.subscribe((state, previous) => {
        if (state.user?.id !== previous.user?.id) session.abort();
      });
      try {
        const file =
          format === 'csv'
            ? await tradesCsv(runId, signal)
            : await performancePdf(runId, signal, (message) =>
                notify(message, 'info')
              );
        signal.throwIfAborted();
        downloadFile(
          file,
          `backtest-${runId}-${format === 'csv' ? 'trades.csv' : 'rapport.pdf'}`
        );
        notify(
          format === 'csv'
            ? 'Téléchargement des trades lancé.'
            : 'Téléchargement du rapport PDF lancé.',
          'success'
        );
      } catch (error) {
        signal.throwIfAborted();
        throw error;
      } finally {
        unsubscribe();
      }
    },
    onError: (error) => {
      if (error.name === 'AbortError') return;
      notify(
        error instanceof ReportError
          ? error.message
          : `Impossible de télécharger ${format === 'csv' ? 'les trades' : 'le rapport PDF'}. Réessaie depuis ce backtest.`,
        'error'
      );
    },
  });
  return (
    <Button
      variant="quiet"
      size="sm"
      loading={pending}
      aria-label={label}
      title={label}
      onClick={() => {
        if (!queryClient.isMutating({ mutationKey })) mutate();
      }}
    >
      {format.toUpperCase()}
    </Button>
  );
}

export function ExportActions(props: ExportActionsProps) {
  return (
    <span className="inline-flex items-center gap-1">
      <ExportButton {...props} format="csv" />
      <ExportButton {...props} format="pdf" />
    </span>
  );
}
