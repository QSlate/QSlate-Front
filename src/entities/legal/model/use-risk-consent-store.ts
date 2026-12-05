'use client';

import { create } from 'zustand';
import { devtools, persist } from 'zustand/middleware';

import {
  type DisclaimerLanguage,
  isDisclaimerLanguage,
  RISK_DISCLAIMER_VERSION,
} from './risk-disclaimer';

export const RISK_CONSENT_STORAGE_KEY = 'qslate_risk_consent';
const RISK_CONSENT_STORAGE_VERSION = 1;

/** One user's acknowledgment of a given disclaimer version. */
export interface RiskConsent {
  readonly version: string;
  /** ISO-8601 timestamp of the acknowledgment. */
  readonly acceptedAt: string;
}

export interface RiskConsentState {
  readonly language: DisclaimerLanguage;
  /** Acknowledgments keyed by user id. */
  readonly consents: Readonly<Record<string, RiskConsent>>;
}

export interface RiskConsentActions {
  readonly setLanguage: (language: DisclaimerLanguage) => void;
  readonly acknowledge: (userKey: string, at?: Date) => void;
  readonly reset: () => void;
}

export type RiskConsentStore = RiskConsentState & RiskConsentActions;

const INITIAL_STATE: RiskConsentState = { language: 'fr', consents: {} };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function sanitizeConsents(value: unknown): Record<string, RiskConsent> {
  if (!isRecord(value)) return {};
  const consents: Record<string, RiskConsent> = {};
  for (const [userKey, entry] of Object.entries(value)) {
    if (
      isRecord(entry) &&
      typeof entry.version === 'string' &&
      typeof entry.acceptedAt === 'string'
    ) {
      consents[userKey] = {
        version: entry.version,
        acceptedAt: entry.acceptedAt,
      };
    }
  }
  return consents;
}

function sanitizeState(value: unknown): RiskConsentState {
  if (!isRecord(value)) return INITIAL_STATE;
  return {
    language: isDisclaimerLanguage(value.language)
      ? value.language
      : INITIAL_STATE.language,
    consents: sanitizeConsents(value.consents),
  };
}

/**
 * Risk disclaimer language and per-user acknowledgments, kept in
 * localStorage: the auth service has no field to store them server-side yet.
 */
export const useRiskConsentStore = create<RiskConsentStore>()(
  devtools(
    persist<
      RiskConsentStore,
      [['zustand/devtools', never]],
      [],
      RiskConsentState
    >(
      (set) => ({
        ...INITIAL_STATE,
        setLanguage: (language) =>
          set({ language }, false, 'riskConsent/setLanguage'),
        acknowledge: (userKey, at = new Date()) =>
          set(
            (state) => ({
              consents: {
                ...state.consents,
                [userKey]: {
                  version: RISK_DISCLAIMER_VERSION,
                  acceptedAt: at.toISOString(),
                },
              },
            }),
            false,
            'riskConsent/acknowledge'
          ),
        reset: () => set(INITIAL_STATE, false, 'riskConsent/reset'),
      }),
      {
        name: RISK_CONSENT_STORAGE_KEY,
        version: RISK_CONSENT_STORAGE_VERSION,
        partialize: ({ language, consents }) => ({ language, consents }),
        migrate: (persistedState) => sanitizeState(persistedState),
        merge: (persistedState, currentState) => ({
          ...currentState,
          ...sanitizeState(persistedState),
        }),
      }
    ),
    { name: 'QSlateRiskConsentStore' }
  )
);

export const selectDisclaimerLanguage = (
  state: RiskConsentStore
): DisclaimerLanguage => state.language;

/** True when the user acknowledged the current disclaimer version. */
export function hasCurrentConsent(
  state: RiskConsentState,
  userKey: string
): boolean {
  return state.consents[userKey]?.version === RISK_DISCLAIMER_VERSION;
}
