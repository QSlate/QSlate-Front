import { RUNNER_SCOPES, type RunnerScope } from '@/entities/api-key';

export type ScopePreset = 'full' | 'read-only' | 'custom';

export const SCOPE_PRESET_LABELS: Readonly<Record<ScopePreset, string>> = {
  full: 'Runner complet',
  'read-only': 'Lecture seule',
  custom: 'Personnalisé',
};

/** Scopes granted by each named preset (`custom` keeps the current pick). */
export const PRESET_SCOPES: Readonly<
  Record<Exclude<ScopePreset, 'custom'>, readonly RunnerScope[]>
> = {
  full: RUNNER_SCOPES,
  'read-only': ['runner:heartbeat', 'runner:configs:read'],
};

/** Preset matching exactly `scopes`, or `custom`. */
export function presetOf(scopes: readonly RunnerScope[]): ScopePreset {
  const picked = new Set(scopes);
  for (const preset of ['full', 'read-only'] as const) {
    const expected = PRESET_SCOPES[preset];
    if (
      expected.length === picked.size &&
      expected.every((scope) => picked.has(scope))
    )
      return preset;
  }
  return 'custom';
}

/** Scopes in catalogue order, without duplicates. */
export function orderScopes(
  scopes: Iterable<RunnerScope>
): readonly RunnerScope[] {
  const picked = new Set(scopes);
  return RUNNER_SCOPES.filter((scope) => picked.has(scope));
}
