'use client';

import { create } from 'zustand';
import { devtools, persist } from 'zustand/middleware';

import { useHydratedStore } from '@/shared/lib/store';

import type {
  ColorblindMode,
  ThemeMode,
  UserPreferencesState,
  UserSession,
  UserStore,
} from './types';
import { DEFAULT_USER_PREFERENCES, LAB_TOUR_SECTIONS } from './types';

export const USER_PREFERENCES_STORAGE_KEY = 'qslate_user_preferences';
const USER_PREFERENCES_STORAGE_VERSION = 1;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isThemeMode(value: unknown): value is ThemeMode {
  return value === 'dark' || value === 'light';
}

function isColorblindMode(value: unknown): value is ColorblindMode {
  return value === 'none' || value === 'orange-blue';
}

function sanitizePreferences(
  value: unknown,
  fallback: UserPreferencesState
): UserPreferencesState {
  if (!isRecord(value)) {
    return { ...fallback };
  }

  return {
    theme: isThemeMode(value.theme) ? value.theme : fallback.theme,
    colorblindMode: isColorblindMode(value.colorblindMode)
      ? value.colorblindMode
      : fallback.colorblindMode,
    sidebarCollapsed:
      typeof value.sidebarCollapsed === 'boolean'
        ? value.sidebarCollapsed
        : fallback.sidebarCollapsed,
    hasCompletedOnboarding: isRecord(value.hasCompletedOnboarding)
      ? Object.fromEntries(
          Object.entries(value.hasCompletedOnboarding).flatMap(
            ([id, completed]) => {
              if (!/^[1-9]\d*$/.test(id)) return [];
              if (completed === true) return [[id, { lab: true }] as const];
              if (!isRecord(completed)) return [];
              const sections = LAB_TOUR_SECTIONS.flatMap((section) =>
                completed[section] === true ? [[section, true] as const] : []
              );
              return sections.length
                ? [[id, Object.fromEntries(sections)] as const]
                : [];
            }
          )
        )
      : fallback.hasCompletedOnboarding,
  };
}

function selectPersistedPreferences({
  theme,
  colorblindMode,
  sidebarCollapsed,
  hasCompletedOnboarding,
}: UserStore): UserPreferencesState {
  return { theme, colorblindMode, sidebarCollapsed, hasCompletedOnboarding };
}

export const useUserStore = create<UserStore>()(
  devtools(
    persist<UserStore, [['zustand/devtools', never]], [], UserPreferencesState>(
      (set) => ({
        ...DEFAULT_USER_PREFERENCES,
        session: null,

        setTheme: (theme: ThemeMode) => set({ theme }, false, 'user/setTheme'),

        toggleTheme: () =>
          set(
            (state) => ({
              theme: state.theme === 'dark' ? 'light' : 'dark',
            }),
            false,
            'user/toggleTheme'
          ),

        setColorblindMode: (colorblindMode: ColorblindMode) =>
          set({ colorblindMode }, false, 'user/setColorblindMode'),

        toggleColorblindMode: () =>
          set(
            (state) => ({
              colorblindMode:
                state.colorblindMode === 'none' ? 'orange-blue' : 'none',
            }),
            false,
            'user/toggleColorblindMode'
          ),

        setSidebarCollapsed: (sidebarCollapsed: boolean) =>
          set({ sidebarCollapsed }, false, 'user/setSidebarCollapsed'),

        toggleSidebar: () =>
          set(
            (state) => ({
              sidebarCollapsed: !state.sidebarCollapsed,
            }),
            false,
            'user/toggleSidebar'
          ),

        completeOnboarding: (userId, section) =>
          set(
            (state) => ({
              hasCompletedOnboarding: {
                ...state.hasCompletedOnboarding,
                [userId]: {
                  ...state.hasCompletedOnboarding[userId],
                  [section]: true,
                },
              },
            }),
            false,
            'user/completeOnboarding'
          ),

        hydrateRemotePreferences: (remote: {
          theme?: string;
          colorblind_mode?: boolean;
        }) =>
          set(
            (state) => {
              let updatedTheme = state.theme;
              if (remote.theme === 'dark' || remote.theme === 'light') {
                updatedTheme = remote.theme;
              }
              let updatedColorblind = state.colorblindMode;
              if (typeof remote.colorblind_mode === 'boolean') {
                updatedColorblind = remote.colorblind_mode
                  ? 'orange-blue'
                  : 'none';
              }
              if (
                updatedTheme === state.theme &&
                updatedColorblind === state.colorblindMode
              ) {
                return state;
              }
              return {
                ...state,
                theme: updatedTheme,
                colorblindMode: updatedColorblind,
              };
            },
            false,
            'user/hydrateRemotePreferences'
          ),

        resetPreferences: () =>
          set({ ...DEFAULT_USER_PREFERENCES }, false, 'user/resetPreferences'),

        setSession: (session: UserSession) =>
          set({ session }, false, 'user/setSession'),

        clearSession: () => set({ session: null }, false, 'user/clearSession'),
      }),
      {
        name: USER_PREFERENCES_STORAGE_KEY,
        version: USER_PREFERENCES_STORAGE_VERSION,
        partialize: selectPersistedPreferences,
        migrate: (persistedState) =>
          sanitizePreferences(persistedState, DEFAULT_USER_PREFERENCES),
        merge: (persistedState, currentState) => ({
          ...currentState,
          ...sanitizePreferences(
            persistedState,
            selectPersistedPreferences(currentState)
          ),
        }),
      }
    ),
    { name: 'QSlateUserStore' }
  )
);

export const selectTheme = (state: UserStore): ThemeMode => state.theme;

export const selectColorblindMode = (state: UserStore): ColorblindMode =>
  state.colorblindMode;

export const selectSidebarCollapsed = (state: UserStore): boolean =>
  state.sidebarCollapsed;

export const selectSession = (state: UserStore): UserSession | null =>
  state.session;

export function useUserTheme(): ThemeMode {
  return useHydratedStore(
    useUserStore,
    selectTheme,
    DEFAULT_USER_PREFERENCES.theme
  );
}
