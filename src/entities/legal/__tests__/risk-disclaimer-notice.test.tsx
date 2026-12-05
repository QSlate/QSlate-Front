// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { RISK_DISCLAIMER, RiskDisclaimerNotice, useRiskConsentStore } from '..';

beforeEach(() => {
  localStorage.clear();
  useRiskConsentStore.getState().reset();
});

afterEach(() => {
  cleanup();
});

describe('RiskDisclaimerNotice', () => {
  it('always shows the mandatory French AMF warning', () => {
    render(<RiskDisclaimerNotice />);

    const notice = screen.getByRole('complementary', {
      name: 'Avertissement sur les risques',
    });
    expect(notice.getAttribute('lang')).toBe('fr');
    expect(notice.textContent).toContain(
      "Le trading comporte des risques de perte importants. QSlate fournit des outils d'analyse et de simulation (Backtesting) qui ne garantissent en aucun cas des performances futures."
    );
    expect(
      screen.queryByRole('button', { name: /fermer|masquer/i })
    ).toBeNull();
  });

  it('unfolds the full notice on demand', () => {
    render(<RiskDisclaimerNotice />);

    const toggle = screen.getByRole('button', {
      name: "Lire l'avertissement complet",
    });
    const [firstParagraph = ''] = RISK_DISCLAIMER.fr.details;
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    const details = document.getElementById(
      toggle.getAttribute('aria-controls') ?? ''
    );
    expect(details?.hidden).toBe(true);
    expect(details?.textContent).toContain(firstParagraph);

    fireEvent.click(toggle);

    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(details?.hidden).toBe(false);
  });

  it('switches to English and remembers the choice', () => {
    render(<RiskDisclaimerNotice />);

    fireEvent.click(screen.getByRole('button', { name: 'English' }));

    const notice = screen.getByRole('complementary', { name: 'Risk warning' });
    expect(notice.getAttribute('lang')).toBe('en');
    expect(notice.textContent).toContain(RISK_DISCLAIMER.en.summary);
    expect(useRiskConsentStore.getState().language).toBe('en');
  });
});
