'use client';

import { create } from 'zustand';
import { devtools } from 'zustand/middleware';

/** Moment the replay of a backtest is showing. */
export interface ReplayCursor {
  readonly backtestId: string;
  /** Unix seconds of the candle under the replay cursor. */
  readonly time: number;
  readonly playing: boolean;
}

export interface ReplayCursorState {
  /** Null when no replay is running: widgets show the whole run. */
  readonly cursor: ReplayCursor | null;
  /** Bumped by `leave`: the replay widget resets when it changes. */
  readonly leaveCount: number;
  publish: (cursor: ReplayCursor) => void;
  /** The replay stopped on its own (unmounted, other backtest). */
  clear: () => void;
  /** The user asked to leave the replay from any synced widget. */
  leave: () => void;
}

/**
 * Cursor of the time-travel replay, shared with the result widgets of the
 * dashboard. Not persisted: a reload starts outside any replay.
 */
export const useReplayCursorStore = create<ReplayCursorState>()(
  devtools(
    (set) => ({
      cursor: null,
      leaveCount: 0,
      publish: (cursor) =>
        set(
          (state) =>
            state.cursor?.backtestId === cursor.backtestId &&
            state.cursor.time === cursor.time &&
            state.cursor.playing === cursor.playing
              ? state
              : { cursor },
          false,
          'replayCursor/publish'
        ),
      clear: () => set({ cursor: null }, false, 'replayCursor/clear'),
      leave: () =>
        set(
          (state) => ({ cursor: null, leaveCount: state.leaveCount + 1 }),
          false,
          'replayCursor/leave'
        ),
    }),
    { name: 'QSlateReplayCursorStore' }
  )
);

/** Replay cursor of `backtestId`, or null when it is not being replayed. */
export function useReplayCursor(
  backtestId: string | null
): ReplayCursor | null {
  return useReplayCursorStore((state) =>
    state.cursor !== null && state.cursor.backtestId === backtestId
      ? state.cursor
      : null
  );
}
