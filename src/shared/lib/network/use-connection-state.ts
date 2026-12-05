'use client';

import { useSyncExternalStore } from 'react';

/**
 * `restored` lasts a few seconds after the network comes back, so the user
 * sees that the app reconnected before the banner goes away.
 */
export type ConnectionState = 'online' | 'offline' | 'restored';

export const RESTORED_NOTICE_MS = 4_000;

let state: ConnectionState = 'online';
let restoredTimer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

function emit(next: ConnectionState) {
  if (next === state) return;
  state = next;
  for (const listener of listeners) listener();
}

function handleOffline() {
  clearTimeout(restoredTimer);
  emit('offline');
}

function handleOnline() {
  if (state !== 'offline') return;
  emit('restored');
  clearTimeout(restoredTimer);
  restoredTimer = setTimeout(() => emit('online'), RESTORED_NOTICE_MS);
}

function subscribe(listener: () => void): () => void {
  if (listeners.size === 0) {
    state = navigator.onLine ? 'online' : 'offline';
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
  }
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size > 0) return;
    window.removeEventListener('online', handleOnline);
    window.removeEventListener('offline', handleOffline);
    clearTimeout(restoredTimer);
    state = 'online';
  };
}

const getSnapshot = () => state;
const getServerSnapshot = (): ConnectionState => 'online';

/** Network state with a short "restored" phase after a reconnection. */
export function useConnectionState(): ConnectionState {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
