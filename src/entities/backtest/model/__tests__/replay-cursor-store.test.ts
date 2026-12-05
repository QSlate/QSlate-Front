// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';

import { useReplayCursor, useReplayCursorStore } from '../replay-cursor-store';

beforeEach(() => {
  useReplayCursorStore.setState({ cursor: null, leaveCount: 0 });
});

describe('useReplayCursorStore', () => {
  it('starts outside any replay', () => {
    expect(useReplayCursorStore.getState().cursor).toBeNull();
  });

  it('publishes the cursor and keeps the same object for the same moment', () => {
    const { publish } = useReplayCursorStore.getState();
    publish({ backtestId: 'bt', time: 10, playing: true });
    const first = useReplayCursorStore.getState().cursor;
    publish({ backtestId: 'bt', time: 10, playing: true });

    expect(useReplayCursorStore.getState().cursor).toBe(first);
    publish({ backtestId: 'bt', time: 11, playing: true });
    expect(useReplayCursorStore.getState().cursor?.time).toBe(11);
  });

  it('clears silently, and counts the user leaving', () => {
    const store = useReplayCursorStore.getState();
    store.publish({ backtestId: 'bt', time: 10, playing: false });
    store.clear();
    expect(useReplayCursorStore.getState()).toMatchObject({
      cursor: null,
      leaveCount: 0,
    });

    store.publish({ backtestId: 'bt', time: 12, playing: false });
    store.leave();
    expect(useReplayCursorStore.getState()).toMatchObject({
      cursor: null,
      leaveCount: 1,
    });
  });

  it('only gives the cursor to widgets of the replayed backtest', () => {
    const { result: same } = renderHook(() => useReplayCursor('bt'));
    const { result: other } = renderHook(() => useReplayCursor('other'));

    act(() =>
      useReplayCursorStore
        .getState()
        .publish({ backtestId: 'bt', time: 5, playing: true })
    );

    expect(same.current).toEqual({ backtestId: 'bt', time: 5, playing: true });
    expect(other.current).toBeNull();
  });
});
