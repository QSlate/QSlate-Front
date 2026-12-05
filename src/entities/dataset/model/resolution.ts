/** Resolution Market Data serves a dataset without one (custom uploads). */
export const DEFAULT_RESOLUTION = '1d';

const UNIT_SECONDS = { m: 60, h: 3_600, d: 86_400, w: 604_800 } as const;
const UNIT_LABELS = { m: 'min', h: 'h', d: 'j', w: 'sem' } as const;
type ResolutionUnit = keyof typeof UNIT_SECONDS;

const RESOLUTION_PATTERN = /^(\d{1,4})([a-z])$/u;

function isResolutionUnit(unit: string): unit is ResolutionUnit {
  return Object.hasOwn(UNIT_SECONDS, unit);
}

/** `15m` → 15 minutes. Null for anything else (`raw`, `1y`, `0h`). */
function parseResolution(
  resolution: string
): { readonly count: number; readonly unit: ResolutionUnit } | null {
  const [, digits, unit] = RESOLUTION_PATTERN.exec(resolution) ?? [];
  const count = Number(digits);
  if (!unit || !isResolutionUnit(unit) || !(count > 0)) return null;
  return { count, unit };
}

/**
 * Length of one candle in seconds. A dataset without a resolution is read
 * daily, and an unknown one counts as a day: the window is then wider than
 * needed but still holds the latest candles.
 */
export function resolutionSeconds(resolution: string | null): number {
  const parsed = parseResolution(resolution ?? DEFAULT_RESOLUTION);
  return parsed ? parsed.count * UNIT_SECONDS[parsed.unit] : UNIT_SECONDS.d;
}

/** "15 min", "1 h", "1 j", "1 sem". Unknown values are shown as sent. */
export function formatResolution(resolution: string): string {
  const parsed = parseResolution(resolution);
  return parsed ? `${parsed.count} ${UNIT_LABELS[parsed.unit]}` : resolution;
}
