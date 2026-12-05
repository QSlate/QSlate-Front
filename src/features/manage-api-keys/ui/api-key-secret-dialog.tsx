'use client';

import { Check, Copy, Eye, EyeOff, TriangleAlert } from 'lucide-react';
import { useState } from 'react';

import { runnerScopeLabel } from '@/entities/api-key';
import type { NewAPIKeyDto } from '@/shared/api';
import { Badge, Button, Dialog, IconButton } from '@/shared/ui';

const MASK = '•'.repeat(24);

/** Keeps the public `qsl_<id>.` start and hides the random part. */
function maskSecret(secret: string): string {
  const dot = secret.indexOf('.');
  return dot === -1 ? MASK : `${secret.slice(0, dot + 1)}${MASK}`;
}

interface ApiKeySecretDialogProps {
  readonly created: NewAPIKeyDto;
  readonly onClose: () => void;
  /** Reports a failed copy (clipboard blocked). */
  readonly onCopyFailed?: (() => void) | undefined;
}

/**
 * Shows a new key's secret exactly once. It stays masked until the user
 * reveals it, and the copy button works without revealing it.
 */
export function ApiKeySecretDialog({
  created,
  onClose,
  onCopyFailed,
}: ApiKeySecretDialogProps) {
  const [revealed, setRevealed] = useState(false);
  const [copied, setCopied] = useState(false);
  const { key, secret } = created;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(secret);
      setCopied(true);
    } catch {
      setRevealed(true);
      onCopyFailed?.();
    }
  };

  return (
    <Dialog
      title="Copie ta clé maintenant"
      description={`Clé « ${key.name} » créée.`}
      onClose={onClose}
      footer={
        <Button variant="primary" onClick={onClose}>
          J&apos;ai enregistré la clé
        </Button>
      }
    >
      <div className="mt-4 flex flex-col gap-3">
        <p
          role="note"
          className="m-0 flex items-start gap-2 rounded-lg border border-warn/40 bg-warn-soft px-3 py-2 text-[12.5px] text-fg"
        >
          <TriangleAlert
            aria-hidden="true"
            size={15}
            className="mt-px shrink-0 text-warn"
          />
          Ce secret ne sera plus jamais affiché. Range-le dans un gestionnaire
          de mots de passe ou dans la variable d&apos;environnement de ton
          runner.
        </p>
        <div className="flex items-center gap-1.5 rounded-lg border border-line bg-sunken p-2">
          <code
            aria-label={revealed ? 'Clé secrète' : 'Clé secrète masquée'}
            className="min-w-0 flex-1 break-all font-mono text-xs text-fg"
          >
            {revealed ? secret : maskSecret(secret)}
          </code>
          <IconButton
            icon={revealed ? <EyeOff size={14} /> : <Eye size={14} />}
            label={revealed ? 'Masquer la clé' : 'Afficher la clé'}
            aria-pressed={revealed}
            size="sm"
            onClick={() => setRevealed((shown) => !shown)}
          />
          <IconButton
            icon={copied ? <Check size={14} /> : <Copy size={14} />}
            label={copied ? 'Clé copiée' : 'Copier la clé'}
            size="sm"
            onClick={() => void copy()}
          />
        </div>
        <span role="status" className="sr-only">
          {copied ? 'Clé copiée dans le presse-papiers.' : ''}
        </span>
        <div className="flex flex-wrap items-center gap-1.5 text-[11.5px] text-fg-3">
          Permissions :
          {key.scopes.map((scope) => (
            <Badge key={scope} tone="brand">
              {runnerScopeLabel(scope)}
            </Badge>
          ))}
        </div>
      </div>
    </Dialog>
  );
}
