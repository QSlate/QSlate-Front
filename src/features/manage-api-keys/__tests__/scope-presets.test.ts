import { describe, expect, it } from 'vitest';

import { RUNNER_SCOPES } from '@/entities/api-key';

import { orderScopes, PRESET_SCOPES, presetOf } from '..';

describe('scope presets', () => {
  it('recognises the full and read-only presets in any order', () => {
    expect(presetOf(RUNNER_SCOPES)).toBe('full');
    expect(presetOf(['runner:configs:read', 'runner:heartbeat'])).toBe(
      'read-only'
    );
  });

  it('falls back to custom for any other pick', () => {
    expect(presetOf(['runner:results:write'])).toBe('custom');
    expect(presetOf([])).toBe('custom');
  });

  it('keeps the read-only preset free of write access', () => {
    expect(PRESET_SCOPES['read-only']).not.toContain('runner:results:write');
  });

  it('orders scopes like the catalogue and drops duplicates', () => {
    expect(
      orderScopes([
        'runner:results:write',
        'runner:heartbeat',
        'runner:heartbeat',
      ])
    ).toEqual(['runner:heartbeat', 'runner:results:write']);
  });
});
