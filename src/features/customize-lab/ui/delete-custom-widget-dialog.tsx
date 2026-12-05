'use client';

import type { InstalledWidget } from '@/shared/api';
import { Button, Dialog } from '@/shared/ui';

import { useDeleteCustomWidget } from '../api/delete-custom-widget';

interface DeleteCustomWidgetDialogProps {
  readonly widget: InstalledWidget;
  readonly onDeleted: (widget: InstalledWidget) => void;
  readonly onClose: () => void;
}

/** Confirms the definitive deletion of a custom widget. */
export function DeleteCustomWidgetDialog({
  widget,
  onDeleted,
  onClose,
}: DeleteCustomWidgetDialogProps) {
  const remove = useDeleteCustomWidget();
  // Stay open while deleting: mutate callbacks do not run once unmounted.
  const close = () => {
    if (!remove.isPending) onClose();
  };

  return (
    <Dialog
      title="Supprimer ce widget ?"
      description={`« ${widget.name} » sera retiré de tous tes dashboards et des indicateurs du graphique de prix. Cette action est définitive.`}
      onClose={close}
      footer={
        <>
          <Button variant="quiet" disabled={remove.isPending} onClick={close}>
            Annuler
          </Button>
          <Button
            variant="danger"
            loading={remove.isPending}
            onClick={() =>
              remove.mutate(widget.id, { onSuccess: () => onDeleted(widget) })
            }
          >
            {remove.isPending ? 'Suppression…' : 'Supprimer'}
          </Button>
        </>
      }
    >
      {remove.isError ? (
        <p
          role="alert"
          className="m-0 mt-4 rounded-lg border border-loss/40 bg-loss-soft px-3 py-2 text-[12.5px] text-loss"
        >
          Impossible de supprimer le widget. Vérifie ta connexion puis réessaie.
        </p>
      ) : null}
    </Dialog>
  );
}
