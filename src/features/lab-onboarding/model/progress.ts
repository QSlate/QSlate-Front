import { create } from 'zustand';

import type { LabTourSection } from '@/entities/user';

interface TourProgress {
  readonly userId: number | null;
  readonly steps: Readonly<Partial<Record<LabTourSection, number | undefined>>>;
  setStep: (
    userId: number,
    section: LabTourSection,
    step: number | undefined
  ) => void;
}

// Each visited screen can resume while the user moves through the rail.
export const useTourProgress = create<TourProgress>((set) => ({
  userId: null,
  steps: {},
  setStep: (userId, section, step) =>
    set((state) => ({
      userId,
      steps: {
        ...(state.userId === userId ? state.steps : {}),
        [section]: step,
      },
    })),
}));
