export const ONBOARDING_STEPS = [
  { title: 'Bienvenue dans le Lab', targets: ['workspace'] },
  {
    title: 'Organise ton dashboard',
    targets: ['widget-grip', 'add-widget', 'customize'],
  },
  { title: 'Écris ta stratégie', targets: ['strategies'] },
  { title: 'Lance un backtest', targets: ['composer'] },
] as const;

export type TourTarget = (typeof ONBOARDING_STEPS)[number]['targets'][number];
export const LAST_STEP = ONBOARDING_STEPS.length - 1;
