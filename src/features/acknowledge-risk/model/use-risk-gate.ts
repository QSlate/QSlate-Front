'use client';

import { useCallback, useState } from 'react';

import { hasCurrentConsent, useRiskConsentStore } from '@/entities/legal';
import { useAuthStore } from '@/entities/user';
import { useHydratedStore } from '@/shared/lib/store';

const ANONYMOUS_USER_KEY = 'anonymous';

export interface RiskGate {
  /** Runs `action` at once when the user acknowledged the current notice, otherwise asks first. */
  readonly guard: (action: () => void) => void;
  /** The acknowledgment dialog must be shown. */
  readonly isPrompting: boolean;
  /** Records the acknowledgment, then runs the action that was held back. */
  readonly accept: () => void;
  /** Drops the held-back action without recording anything. */
  readonly dismiss: () => void;
}

/**
 * Blocks simulation actions (backtest, optimisation) until the signed-in
 * user acknowledged the current version of the AMF risk disclaimer.
 */
export function useRiskGate(): RiskGate {
  const userKey = useHydratedStore(
    useAuthStore,
    (state) =>
      state.user === null ? ANONYMOUS_USER_KEY : String(state.user.id),
    ANONYMOUS_USER_KEY
  );
  const acknowledge = useRiskConsentStore((state) => state.acknowledge);
  const [pending, setPending] = useState<(() => void) | null>(null);

  const guard = useCallback(
    (action: () => void) => {
      if (hasCurrentConsent(useRiskConsentStore.getState(), userKey)) action();
      else setPending(() => action);
    },
    [userKey]
  );

  const accept = useCallback(() => {
    acknowledge(userKey);
    setPending(null);
    pending?.();
  }, [acknowledge, pending, userKey]);

  const dismiss = useCallback(() => setPending(null), []);

  return { guard, isPrompting: pending !== null, accept, dismiss };
}
