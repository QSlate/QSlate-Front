'use client';

import type { APIKeyDto } from '@/shared/api';
import { Button, Dialog } from '@/shared/ui';

import { useRevokeApiKey } from '../api/api-key-mutations';

interface RevokeApiKeyDialogProps {
  readonly apiKey: APIKeyDto;
  readonly onRevoked: (apiKey: APIKeyDto) => void;
  readonly onClose: () => void;
}

/** Confirms the definitive revocation of a runner key. */
export function RevokeApiKeyDialog({
  apiKey,
  onRevoked,
  onClose,
}: RevokeApiKeyDialogProps) {
  const revoke = useRevokeApiKey();

  return (
    <Dialog
      title="Révoquer cette clé ?"
      description={`Les runners et scripts qui utilisent « ${apiKey.name} » perdront l'accès immédiatement. Cette action est définitive.`}
      onClose={onClose}
      footer={
        <>
          <Button variant="quiet" onClick={onClose}>
            Annuler
          </Button>
          <Button
            variant="danger"
            loading={revoke.isPending}
            onClick={() =>
              revoke.mutate(apiKey.id, { onSuccess: () => onRevoked(apiKey) })
            }
          >
            {revoke.isPending ? 'Révocation…' : 'Révoquer'}
          </Button>
        </>
      }
    >
      {revoke.isError ? (
        <p
          role="alert"
          className="m-0 mt-4 rounded-lg border border-loss/40 bg-loss-soft px-3 py-2 text-[12.5px] text-loss"
        >
          Impossible de révoquer la clé. Vérifie ta connexion puis réessaie.
        </p>
      ) : null}
    </Dialog>
  );
}
