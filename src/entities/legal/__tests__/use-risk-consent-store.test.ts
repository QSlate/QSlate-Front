// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';

import {
  hasCurrentConsent,
  RISK_CONSENT_STORAGE_KEY,
  RISK_DISCLAIMER_VERSION,
  selectDisclaimerLanguage,
  useRiskConsentStore,
} from '../index';

describe('useRiskConsentStore', () => {
  beforeEach(() => {
    localStorage.clear();
    useRiskConsentStore.getState().reset();
  });

  it('starts in French with no acknowledgment', () => {
    const state = useRiskConsentStore.getState();
    expect(selectDisclaimerLanguage(state)).toBe('fr');
    expect(state.consents).toEqual({});
    expect(hasCurrentConsent(state, '42')).toBe(false);
  });

  it('switches the disclaimer language', () => {
    useRiskConsentStore.getState().setLanguage('en');
    expect(useRiskConsentStore.getState().language).toBe('en');
  });

  it('records the current version and time for one user only', () => {
    const at = new Date('2026-12-05T10:00:00Z');
    useRiskConsentStore.getState().acknowledge('42', at);

    const state = useRiskConsentStore.getState();
    expect(state.consents['42']).toEqual({
      version: RISK_DISCLAIMER_VERSION,
      acceptedAt: '2026-12-05T10:00:00.000Z',
    });
    expect(hasCurrentConsent(state, '42')).toBe(true);
    expect(hasCurrentConsent(state, '7')).toBe(false);
  });

  it('asks again when the acknowledged version is outdated', () => {
    useRiskConsentStore.setState({
      consents: {
        '42': { version: '2000-01-01', acceptedAt: '2000-01-01T00:00:00Z' },
      },
    });
    expect(hasCurrentConsent(useRiskConsentStore.getState(), '42')).toBe(false);
  });

  it('resets language and acknowledgments', () => {
    const store = useRiskConsentStore.getState();
    store.setLanguage('en');
    store.acknowledge('42');
    store.reset();

    const state = useRiskConsentStore.getState();
    expect(state.language).toBe('fr');
    expect(state.consents).toEqual({});
  });

  it('persists language and acknowledgments', () => {
    useRiskConsentStore.getState().setLanguage('en');
    useRiskConsentStore
      .getState()
      .acknowledge('42', new Date('2026-12-05T10:00:00Z'));

    const raw = localStorage.getItem(RISK_CONSENT_STORAGE_KEY);
    expect(raw).not.toBeNull();
    expect(JSON.parse(raw ?? '{}').state).toEqual({
      language: 'en',
      consents: {
        '42': {
          version: RISK_DISCLAIMER_VERSION,
          acceptedAt: '2026-12-05T10:00:00.000Z',
        },
      },
    });
  });

  it('drops malformed entries when hydrating', async () => {
    localStorage.setItem(
      RISK_CONSENT_STORAGE_KEY,
      JSON.stringify({
        state: {
          language: 'de',
          consents: {
            '42': {
              version: RISK_DISCLAIMER_VERSION,
              acceptedAt: '2026-12-05T10:00:00.000Z',
            },
            '7': { version: 3 },
            '9': 'yes',
          },
        },
        version: 1,
      })
    );

    await useRiskConsentStore.persist.rehydrate();

    const state = useRiskConsentStore.getState();
    expect(state.language).toBe('fr');
    expect(Object.keys(state.consents)).toEqual(['42']);
    expect(hasCurrentConsent(state, '42')).toBe(true);
  });
});
