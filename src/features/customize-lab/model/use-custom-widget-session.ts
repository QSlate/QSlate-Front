'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';

import type { Candle, RunDataset } from '@/entities/dataset';
import { useAuthStore } from '@/entities/user';
import {
  apiClient,
  ApiError,
  type CustomWidget,
  type CustomWidgetInput,
} from '@/shared/api';

import { customKeys } from '../api/custom-widgets';
import { computeCurve, type Curve } from './formula-preview';

const SERVER_UNAVAILABLE = 'Calcul serveur indisponible pour le moment.';

type Preview = {
  source: string;
  datasetId: string;
  datasetVersion: string;
  points: Curve;
  message: string;
};

interface WidgetSessionOptions {
  readonly input: CustomWidgetInput;
  readonly dataset: RunDataset | null;
  readonly bars: readonly Candle[] | undefined;
  readonly dataError: boolean;
  readonly onPlace: (widget: CustomWidget) => Promise<void>;
  readonly onClose: () => void;
}

/** Temporary preview versions and the permanent definition have separate lifetimes. */
export function useCustomWidgetSession({
  input,
  dataset,
  bars,
  dataError,
  onPlace,
  onClose,
}: WidgetSessionOptions) {
  const cache = useQueryClient();
  const owner = useAuthStore((state) => state.user?.id);
  const tempId = useRef<string | null>(null);
  const [created, setCreated] = useState<CustomWidget | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [serverMessage, setServerMessage] = useState('');

  async function archivePreview() {
    if (tempId.current) {
      try {
        await apiClient.deleteCustomWidget(tempId.current);
      } catch (error) {
        if (!(error instanceof ApiError && error.statusCode === 404))
          throw error;
      }
      tempId.current = null;
      void cache.invalidateQueries({ queryKey: customKeys.list(owner) });
    }
  }
  const run = useMutation({
    mutationFn: async () => {
      if (!dataset) return;
      setServerMessage('');
      const result: Preview = {
        source: input.source,
        datasetId: dataset.id,
        datasetVersion: dataset.versionId,
        points: [],
        message: '',
      };
      try {
        result.points = computeCurve(input.source, bars ?? []);
        if (!result.points.length)
          result.message = dataError
            ? 'Impossible de charger les bougies de ce jeu de données.'
            : 'Aucune bougie disponible sur cette période.';
      } catch (error) {
        result.message =
          error instanceof Error ? error.message : 'Formule illisible.';
      }
      setPreview(result);
      // The dispatch endpoint accepts only a stored version. Archive this temporary
      // definition as soon as admission finishes, including on a controller error.
      await archivePreview();
      const temporary = await apiClient.createCustomWidget({
        ...input,
        name: input.name || 'Aperçu de formule',
      });
      tempId.current = temporary.id;
      try {
        const job = await apiClient.previewCustomWidget(
          temporary.id,
          dataset.id
        );
        setServerMessage(
          `Calcul serveur en file d’attente · ${job.job_id.slice(0, 8)}`
        );
      } catch (error) {
        // Without a preview controller the gateway answers 503: the local
        // curve is the whole preview, so this is a note, not an error.
        if (!(error instanceof ApiError && error.statusCode === 503))
          throw error;
        setServerMessage(SERVER_UNAVAILABLE);
      } finally {
        await archivePreview();
      }
    },
  });
  const save = useMutation({
    mutationFn: async () => {
      await archivePreview();
      const widget = created ?? (await apiClient.createCustomWidget(input));
      setCreated(widget);
      cache.setQueryData(customKeys.widget(owner, widget.id), widget);
      void cache.invalidateQueries({ queryKey: customKeys.list(owner) });
      await onPlace(widget);
    },
    onSuccess: onClose,
  });
  const cleanup = useMutation({
    mutationFn: archivePreview,
    onSuccess: onClose,
  });
  const busy = run.isPending || save.isPending || cleanup.isPending;
  function close() {
    if (busy) return;
    if (tempId.current) cleanup.mutate();
    else onClose();
  }
  const current =
    preview?.datasetVersion === dataset?.versionId &&
    preview?.source === input.source &&
    preview?.datasetId === dataset?.id
      ? preview
      : null;
  const previewError = tempId.current
    ? 'La version de test doit encore être archivée. Réessaie pour terminer.'
    : 'L’envoi au sandbox a échoué.';
  return {
    busy,
    created,
    current,
    hasPreview: preview !== null,
    close,
    runPreview: run.mutate,
    previewing: run.isPending,
    serverStatus: run.isError ? previewError : serverMessage,
    save: save.mutate,
    saving: save.isPending,
    saveFailed: save.isError,
    cleanupFailed: cleanup.isError,
  };
}
