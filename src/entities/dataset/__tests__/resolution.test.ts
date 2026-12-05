import { describe, expect, it } from 'vitest';

import { formatResolution, resolutionSeconds } from '../model/resolution';

describe('resolutionSeconds', () => {
  it.each([
    ['1m', 60],
    ['5m', 300],
    ['15m', 900],
    ['1h', 3_600],
    ['4h', 14_400],
    ['1d', 86_400],
    ['1w', 604_800],
  ])('reads %s as %i seconds', (resolution, seconds) => {
    expect(resolutionSeconds(resolution)).toBe(seconds);
  });

  it('reads a dataset without resolution as daily, like Market Data', () => {
    expect(resolutionSeconds(null)).toBe(86_400);
  });

  it.each(['raw', '', '0h', '1y', '15M', '1.5h', ' 1h'])(
    'falls back to one day for %j',
    (resolution) => {
      expect(resolutionSeconds(resolution)).toBe(86_400);
    }
  );
});

describe('formatResolution', () => {
  it.each([
    ['15m', '15 min'],
    ['1h', '1 h'],
    ['4h', '4 h'],
    ['1d', '1 j'],
    ['1w', '1 sem'],
  ])('labels %s as %s', (resolution, label) => {
    expect(formatResolution(resolution)).toBe(label);
  });

  it('shows an unknown resolution as sent', () => {
    expect(formatResolution('raw')).toBe('raw');
  });
});
