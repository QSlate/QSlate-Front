// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { hasCurrentConsent, useRiskConsentStore } from '@/entities/legal';
import { useAuthStore } from '@/entities/user';

import { useRiskGate } from '..';

beforeEach(() => {
  localStorage.clear();
  useRiskConsentStore.getState().reset();
  useAuthStore.setState({ user: null });
  vi.clearAllMocks();
});

describe('useRiskGate', () => {
  it('runs the action at once when the user already acknowledged', () => {
    useRiskConsentStore.getState().acknowledge('anonymous');
    const action = vi.fn();
    const { result } = renderHook(() => useRiskGate());

    act(() => result.current.guard(action));

    expect(action).toHaveBeenCalledTimes(1);
    expect(result.current.isPrompting).toBe(false);
  });

  it('holds the action back until the user accepts, then records consent', () => {
    const action = vi.fn();
    const { result } = renderHook(() => useRiskGate());

    act(() => result.current.guard(action));
    expect(action).not.toHaveBeenCalled();
    expect(result.current.isPrompting).toBe(true);

    act(() => result.current.accept());

    expect(action).toHaveBeenCalledTimes(1);
    expect(result.current.isPrompting).toBe(false);
    expect(hasCurrentConsent(useRiskConsentStore.getState(), 'anonymous')).toBe(
      true
    );
  });

  it('drops the action when the user dismisses the dialog', () => {
    const action = vi.fn();
    const { result } = renderHook(() => useRiskGate());

    act(() => result.current.guard(action));
    act(() => result.current.dismiss());

    expect(action).not.toHaveBeenCalled();
    expect(result.current.isPrompting).toBe(false);
    expect(useRiskConsentStore.getState().consents).toEqual({});
  });

  it('keys the acknowledgment by the signed-in user', () => {
    useAuthStore.setState({
      user: {
        id: 42,
        email: 'sarah@fund.eu',
        username: 'sarah',
        created_at: '',
        display_name: '',
        email_verified: true,
      },
    });
    useRiskConsentStore.getState().acknowledge('anonymous');
    const action = vi.fn();
    const { result } = renderHook(() => useRiskGate());

    act(() => result.current.guard(action));
    expect(result.current.isPrompting).toBe(true);

    act(() => result.current.accept());
    expect(hasCurrentConsent(useRiskConsentStore.getState(), '42')).toBe(true);
  });
});
