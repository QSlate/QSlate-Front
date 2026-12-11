'use client';

import { Plus, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';

import {
  API_KEY_EXPIRY_WARNING_DAYS,
  apiKeyPrefix,
  type ApiKeyStatus,
  apiKeyStatus,
  runnerScopeLabel,
  sortApiKeys,
  useApiKeys,
} from '@/entities/api-key';
import type { APIKeyDto, NewAPIKeyDto } from '@/shared/api';
import { cn } from '@/shared/lib/class-names';
import {
  Badge,
  type BadgeTone,
  Button,
  IconButton,
  Skeleton,
} from '@/shared/ui';

import { ApiKeySecretDialog } from './api-key-secret-dialog';
import { CreateApiKeyDialog } from './create-api-key-dialog';
import { RevokeApiKeyDialog } from './revoke-api-key-dialog';

const DATE = new Intl.DateTimeFormat('fr-FR', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
});

const HEADERS = ['Clé', 'Permissions', 'Statut', 'Créée le', 'Expire le'];

function statusBadge(status: ApiKeyStatus): {
  readonly label: string;
  readonly tone: BadgeTone;
} {
  switch (status.kind) {
    case 'revoked':
      return { label: 'Révoquée', tone: 'neutral' };
    case 'expired':
      return { label: 'Expirée', tone: 'loss' };
    case 'active':
      return status.daysLeft <= API_KEY_EXPIRY_WARNING_DAYS
        ? {
            label: `Expire dans ${status.daysLeft} j`,
            tone: 'warn',
          }
        : { label: 'Active', tone: 'gain' };
  }
}

export type RunnerKeysNoticeTone = 'success' | 'warning';

interface RunnerKeysManagerProps {
  readonly createButtonTourTarget?: string | undefined;
  /** Reports a finished action (revocation, blocked copy) to the page. */
  readonly onNotice?:
    ((message: string, tone: RunnerKeysNoticeTone) => void) | undefined;
}

/**
 * Runner API keys of the signed-in user: list with permissions and status,
 * creation with a one-time secret reveal, and revocation.
 */
export function RunnerKeysManager({
  onNotice,
  createButtonTourTarget,
}: RunnerKeysManagerProps) {
  const keysQuery = useApiKeys();
  const [now] = useState(() => new Date());
  const [creating, setCreating] = useState(false);
  const [created, setCreated] = useState<NewAPIKeyDto | null>(null);
  const [revoking, setRevoking] = useState<APIKeyDto | null>(null);

  const keys = useMemo(
    () => (keysQuery.data ? sortApiKeys(keysQuery.data, now) : null),
    [keysQuery.data, now]
  );
  const activeCount =
    keys?.filter((key) => apiKeyStatus(key, now).kind === 'active').length ?? 0;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p aria-live="polite" className="m-0 text-[12px] text-fg-3">
          {keys === null
            ? ''
            : keys.length === 0
              ? 'Aucune clé pour le moment.'
              : `${activeCount} active${activeCount > 1 ? 's' : ''} sur ${keys.length}`}
        </p>
        <Button
          size="sm"
          leadingIcon={<Plus size={14} />}
          data-lab-tour-target={createButtonTourTarget}
          aria-haspopup="dialog"
          onClick={() => setCreating(true)}
        >
          Nouvelle clé
        </Button>
      </div>

      {keysQuery.isPending ? (
        <Skeleton className="h-16" />
      ) : keysQuery.isError ? (
        <p role="alert" className="m-0 text-xs text-loss">
          Impossible de charger tes clés.{' '}
          <button
            type="button"
            className="cursor-pointer border-0 bg-transparent p-0 text-xs text-loss underline"
            onClick={() => void keysQuery.refetch()}
          >
            Réessayer
          </button>
        </p>
      ) : keys && keys.length > 0 ? (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-[12.5px]">
            <caption className="sr-only">Clés API du runner</caption>
            <thead>
              <tr className="text-left text-[11px] text-fg-3">
                {HEADERS.map((header) => (
                  <th
                    key={header}
                    scope="col"
                    className="border-b border-line px-2 py-1.5 font-medium"
                  >
                    {header}
                  </th>
                ))}
                <th scope="col" className="border-b border-line px-2 py-1.5">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {keys.map((key) => {
                const status = apiKeyStatus(key, now);
                const badge = statusBadge(status);
                const inactive = status.kind !== 'active';
                return (
                  <tr
                    key={key.id}
                    className={cn(
                      'border-b border-[var(--line-2)] align-top last:border-0',
                      inactive && 'text-fg-3'
                    )}
                  >
                    <th scope="row" className="px-2 py-2 text-left font-normal">
                      <span className="block font-medium">{key.name}</span>
                      <span className="block font-mono text-[11px] text-fg-3">
                        {apiKeyPrefix(key)}
                      </span>
                    </th>
                    <td className="px-2 py-2">
                      <span className="flex flex-wrap gap-1">
                        {key.scopes.map((scope) => (
                          <Badge
                            key={scope}
                            tone={inactive ? 'neutral' : 'brand'}
                          >
                            {runnerScopeLabel(scope)}
                          </Badge>
                        ))}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-2 py-2">
                      <Badge tone={badge.tone} dot>
                        {badge.label}
                      </Badge>
                    </td>
                    <td className="whitespace-nowrap px-2 py-2 font-mono text-fg-3">
                      <time dateTime={key.created_at}>
                        {DATE.format(new Date(key.created_at))}
                      </time>
                    </td>
                    <td className="whitespace-nowrap px-2 py-2 font-mono text-fg-3">
                      <time dateTime={key.expires_at}>
                        {DATE.format(new Date(key.expires_at))}
                      </time>
                    </td>
                    <td className="px-2 py-2 text-right">
                      {status.kind === 'revoked' ? null : (
                        <IconButton
                          icon={<Trash2 size={14} />}
                          label={`Révoquer ${key.name}`}
                          size="sm"
                          aria-haspopup="dialog"
                          onClick={() => setRevoking(key)}
                        />
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : null}

      {creating ? (
        <CreateApiKeyDialog
          onClose={() => setCreating(false)}
          onCreated={(result) => {
            setCreating(false);
            setCreated(result);
          }}
        />
      ) : null}

      {created ? (
        <ApiKeySecretDialog
          created={created}
          onClose={() => setCreated(null)}
          onCopyFailed={() =>
            onNotice?.(
              'Copie impossible : la clé est affichée, sélectionne-la à la main.',
              'warning'
            )
          }
        />
      ) : null}

      {revoking ? (
        <RevokeApiKeyDialog
          apiKey={revoking}
          onClose={() => setRevoking(null)}
          onRevoked={(key) => {
            setRevoking(null);
            onNotice?.(`Clé « ${key.name} » révoquée`, 'success');
          }}
        />
      ) : null}
    </div>
  );
}
