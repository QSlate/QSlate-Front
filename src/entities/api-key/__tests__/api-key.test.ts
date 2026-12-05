import { describe, expect, it } from 'vitest';

import type { APIKeyDto } from '@/shared/api';

import {
  apiKeyPrefix,
  apiKeyStatus,
  isRunnerScope,
  runnerScopeLabel,
  sortApiKeys,
} from '..';

const NOW = new Date('2026-12-05T12:00:00Z');

function key(patch: Partial<APIKeyDto>): APIKeyDto {
  return {
    id: 'abcdefghijklmnopqrstuvwxyz0123456789ABCDEFG',
    name: 'Laptop',
    scopes: ['runner:heartbeat'],
    created_at: '2026-12-01T00:00:00Z',
    expires_at: '2027-03-01T00:00:00Z',
    revoked_at: null,
    ...patch,
  };
}

describe('api key model', () => {
  it('reports active keys with the days left', () => {
    expect(
      apiKeyStatus(key({ expires_at: '2026-12-08T12:00:00Z' }), NOW)
    ).toEqual({ kind: 'active', daysLeft: 3 });
  });

  it('reports expired and revoked keys, revocation first', () => {
    expect(
      apiKeyStatus(key({ expires_at: '2026-12-05T11:59:59Z' }), NOW)
    ).toEqual({ kind: 'expired' });
    expect(
      apiKeyStatus(
        key({
          expires_at: '2026-01-01T00:00:00Z',
          revoked_at: '2026-12-02T00:00:00Z',
        }),
        NOW
      )
    ).toEqual({ kind: 'revoked' });
  });

  it('treats an unreadable expiry as expired', () => {
    expect(apiKeyStatus(key({ expires_at: 'soon' }), NOW)).toEqual({
      kind: 'expired',
    });
  });

  it('shows only the public start of the secret', () => {
    expect(apiKeyPrefix(key({}))).toBe('qsl_abcdefgh…');
  });

  it('lists usable keys first, newest first', () => {
    const revoked = key({ id: 'r', revoked_at: '2026-12-02T00:00:00Z' });
    const expired = key({ id: 'e', expires_at: '2026-12-01T00:00:00Z' });
    const older = key({ id: 'o', created_at: '2026-11-01T00:00:00Z' });
    const newer = key({ id: 'n', created_at: '2026-12-04T00:00:00Z' });

    expect(
      sortApiKeys([revoked, older, expired, newer], NOW).map((k) => k.id)
    ).toEqual(['n', 'o', 'e', 'r']);
  });

  it('labels known scopes and keeps unknown ones as sent', () => {
    expect(isRunnerScope('runner:configs:read')).toBe(true);
    expect(isRunnerScope('admin')).toBe(false);
    expect(runnerScopeLabel('runner:results:write')).toBe(
      'Envoi des résultats'
    );
    expect(runnerScopeLabel('admin')).toBe('admin');
  });
});
