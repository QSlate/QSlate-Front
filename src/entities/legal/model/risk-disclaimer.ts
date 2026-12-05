export type DisclaimerLanguage = 'fr' | 'en';

export const DISCLAIMER_LANGUAGES: readonly DisclaimerLanguage[] = ['fr', 'en'];

/**
 * Bump when the wording changes in substance: every user must then
 * acknowledge the new text again before running a backtest.
 */
export const RISK_DISCLAIMER_VERSION = '2026-12-05';

export interface RiskDisclaimerCopy {
  /** Short label of the notice (banner, dialog title). */
  readonly title: string;
  /** Mandatory AMF risk warning, shown on every surface. */
  readonly summary: string;
  /** Full notice, one paragraph per entry. */
  readonly details: readonly string[];
  /** Label of the acknowledgment checkbox. */
  readonly acknowledgment: string;
  readonly readMore: string;
  readonly confirm: string;
  readonly cancel: string;
}

export const RISK_DISCLAIMER: Readonly<
  Record<DisclaimerLanguage, RiskDisclaimerCopy>
> = {
  fr: {
    title: 'Avertissement sur les risques',
    summary:
      "Le trading comporte des risques de perte importants. QSlate fournit des outils d'analyse et de simulation (Backtesting) qui ne garantissent en aucun cas des performances futures.",
    details: [
      "QSlate est un fournisseur d'outils techniques. QSlate n'est pas un conseiller en investissements financiers (CIF) et ne fournit ni conseil en investissement, ni recommandation personnalisée, ni gestion de portefeuille.",
      'Les résultats affichés sont hypothétiques : ils sont calculés sur des données passées et ne reflètent pas toutes les conditions réelles de marché (liquidité, glissement, frais, latence). Les performances passées ne préjugent pas des performances futures.',
      'Toute décision de trading reste sous ta seule responsabilité. Ne risque que des capitaux dont tu peux supporter la perte.',
    ],
    acknowledgment:
      "J'ai lu et compris cet avertissement : les résultats de QSlate sont des simulations et ne constituent pas un conseil en investissement.",
    readMore: "Lire l'avertissement complet",
    confirm: 'Accepter et continuer',
    cancel: 'Annuler',
  },
  en: {
    title: 'Risk warning',
    summary:
      'Trading involves a significant risk of loss. QSlate provides analysis and simulation tools (Backtesting) that in no way guarantee future performance.',
    details: [
      'QSlate is a technical tool provider. QSlate is not a financial investment advisor (CIF) and provides no investment advice, personalised recommendation or portfolio management.',
      'Results shown are hypothetical: they are computed on past data and do not reflect every real market condition (liquidity, slippage, fees, latency). Past performance is not indicative of future results.',
      'Every trading decision remains your sole responsibility. Only risk capital you can afford to lose.',
    ],
    acknowledgment:
      'I have read and understood this warning: QSlate results are simulations and do not constitute investment advice.',
    readMore: 'Read the full warning',
    confirm: 'Accept and continue',
    cancel: 'Cancel',
  },
};

export const DISCLAIMER_LANGUAGE_LABELS: Readonly<
  Record<DisclaimerLanguage, string>
> = {
  fr: 'Français',
  en: 'English',
};

export function isDisclaimerLanguage(
  value: unknown
): value is DisclaimerLanguage {
  return value === 'fr' || value === 'en';
}
