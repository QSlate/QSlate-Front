import { create } from 'zustand';

interface TourProgress {
  readonly active: { readonly userId: number; readonly step: number } | null;
}

// Remains available when the rail takes the user to Stratégies and back.
export const useTourProgress = create<TourProgress>(() => ({ active: null }));
