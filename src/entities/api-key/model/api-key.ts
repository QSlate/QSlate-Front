import type { APIKeyDto } from '@/shared/api';

/** Scopes the auth service accepts for a runner key. */
export const RUNNER_SCOPES = [
  'runner:heartbeat',
  'runner:configs:read',
  'runner:results:write',
] as const;

export type RunnerScope = (typeof RUNNER_SCOPES)[number];

export interface RunnerScopeInfo {
  readonly label: string;
  readonly description: string;
}

export const RUNNER_SCOPE_INFO: Readonly<Record<RunnerScope, RunnerScopeInfo>> =
  {
    'runner:heartbeat': {
      label: 'Signal de vie',
      description: 'Le runner signale qu’il est en ligne.',
    },
    'runner:configs:read': {
      label: 'Lecture des configs',
      description: 'Le runner lit les configurations de backtest à exécuter.',
    },
    'runner:results:write': {
      label: 'Envoi des résultats',
      description: 'Le runner renvoie les résultats de ses backtests.',
    },
  };

export function isRunnerScope(value: string): value is RunnerScope {
  return RUNNER_SCOPES.some((scope) => scope === value);
}

/** Readable label of a scope; unknown scopes are shown as sent. */
export function runnerScopeLabel(scope: string): string {
  return isRunnerScope(scope) ? RUNNER_SCOPE_INFO[scope].label : scope;
}

/** Backend limits of a key: name length and validity window. */
export const API_KEY_NAME_MAX_LENGTH = 100;
export const API_KEY_MIN_DAYS = 1;
export const API_KEY_MAX_DAYS = 365;

/** A key expiring within this many days is flagged. */
export const API_KEY_EXPIRY_WARNING_DAYS = 7;

const DAY_MS = 86_400_000;

export type ApiKeyStatus =
  | { readonly kind: 'active'; readonly daysLeft: number }
  | { readonly kind: 'expired' }
  | { readonly kind: 'revoked' };

export function apiKeyStatus(key: APIKeyDto, now: Date): ApiKeyStatus {
  if (key.revoked_at) return { kind: 'revoked' };
  const remaining = Date.parse(key.expires_at) - now.getTime();
  if (!(remaining > 0)) return { kind: 'expired' };
  return { kind: 'active', daysLeft: Math.ceil(remaining / DAY_MS) };
}

/**
 * Public start of the secret (`qsl_<id>.…`): it identifies a key without
 * revealing anything, since the id is not secret.
 */
export function apiKeyPrefix(key: Pick<APIKeyDto, 'id'>): string {
  return `qsl_${key.id.slice(0, 8)}…`;
}

const STATUS_ORDER: Readonly<Record<ApiKeyStatus['kind'], number>> = {
  active: 0,
  expired: 1,
  revoked: 2,
};

/** Usable keys first, then expired, then revoked; newest first in each. */
export function sortApiKeys(
  keys: readonly APIKeyDto[],
  now: Date
): readonly APIKeyDto[] {
  return [...keys].sort(
    (a, b) =>
      STATUS_ORDER[apiKeyStatus(a, now).kind] -
        STATUS_ORDER[apiKeyStatus(b, now).kind] ||
      Date.parse(b.created_at) - Date.parse(a.created_at)
  );
}
