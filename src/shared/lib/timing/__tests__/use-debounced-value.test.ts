// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useDebouncedValue } from '../use-debounced-value';

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('useDebouncedValue', () => {
  it('waits for the value to stop changing', () => {
    const { result, rerender } = renderHook(
      ({ value }) => useDebouncedValue(value, 250),
      { initialProps: { value: 'b' } }
    );
    expect(result.current).toBe('b');

    rerender({ value: 'bt' });
    act(() => vi.advanceTimersByTime(200));
    rerender({ value: 'btc' });
    act(() => vi.advanceTimersByTime(200));
    expect(result.current).toBe('b');

    act(() => vi.advanceTimersByTime(50));
    expect(result.current).toBe('btc');
  });
});
