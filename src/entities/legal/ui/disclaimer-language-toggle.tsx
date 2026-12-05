'use client';

import { useHydratedStore } from '@/shared/lib/store';
import { SegmentedControl, type SegmentedOption } from '@/shared/ui';

import {
  DISCLAIMER_LANGUAGE_LABELS,
  DISCLAIMER_LANGUAGES,
  type DisclaimerLanguage,
} from '../model/risk-disclaimer';
import {
  selectDisclaimerLanguage,
  useRiskConsentStore,
} from '../model/use-risk-consent-store';

const LANGUAGE_OPTIONS: readonly SegmentedOption<DisclaimerLanguage>[] =
  DISCLAIMER_LANGUAGES.map((language) => ({
    value: language,
    label: language.toUpperCase(),
    ariaLabel: DISCLAIMER_LANGUAGE_LABELS[language],
  }));

interface DisclaimerLanguageToggleProps {
  readonly className?: string | undefined;
}

/** FR / EN switch shared by every risk disclaimer surface. */
export function DisclaimerLanguageToggle({
  className,
}: DisclaimerLanguageToggleProps) {
  const language = useDisclaimerLanguage();
  const setLanguage = useRiskConsentStore((state) => state.setLanguage);
  return (
    <SegmentedControl
      label="Langue de l'avertissement / Warning language"
      options={LANGUAGE_OPTIONS}
      value={language}
      onValueChange={setLanguage}
      size="sm"
      mono
      className={className}
    />
  );
}

/** Disclaimer language, French until the persisted choice is hydrated. */
export function useDisclaimerLanguage(): DisclaimerLanguage {
  return useHydratedStore(useRiskConsentStore, selectDisclaimerLanguage, 'fr');
}
