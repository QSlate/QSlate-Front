'use client';

import { useMemo } from 'react';

import {
  type BacktestResult,
  createResultTimeline,
  type ResultSnapshot,
  type ResultTimeline,
  useReplayCursor,
} from '@/entities/backtest';

/** The replayed moment of the result shown, as the synced widgets see it. */
export interface ReplayMoment {
  /** Unix seconds under the replay cursor. */
  readonly time: number;
  readonly playing: boolean;
  readonly snapshot: ResultSnapshot;
  readonly timeline: ResultTimeline;
}

/** Null outside a replay of `result`: widgets then show the whole run. */
export function useReplayMoment(
  result: BacktestResult | null
): ReplayMoment | null {
  const cursor = useReplayCursor(result?.id ?? null);
  const timeline = useMemo(
    () => (result ? createResultTimeline(result) : null),
    [result]
  );
  return useMemo(
    () =>
      cursor && timeline
        ? {
            time: cursor.time,
            playing: cursor.playing,
            snapshot: timeline.at(cursor.time),
            timeline,
          }
        : null,
    [cursor, timeline]
  );
}
