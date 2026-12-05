// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { RESTORED_NOTICE_MS } from '@/shared/lib/network';

import { ConnectionBanner } from '..';

function setNetwork(online: boolean) {
  Object.defineProperty(navigator, 'onLine', {
    configurable: true,
    get: () => online,
  });
}

function goOffline() {
  setNetwork(false);
  act(() => {
    window.dispatchEvent(new Event('offline'));
  });
}

function goOnline() {
  setNetwork(true);
  act(() => {
    window.dispatchEvent(new Event('online'));
  });
}

beforeEach(() => {
  vi.useFakeTimers();
  setNetwork(true);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('ConnectionBanner', () => {
  it('stays silent while the network is up', () => {
    render(<ConnectionBanner />);

    expect(screen.getByRole('status').textContent).toBe('');
  });

  it('warns when the network drops, then confirms the reconnection', () => {
    render(<ConnectionBanner />);

    goOffline();
    expect(screen.getByRole('status').textContent).toMatch(
      /^Hors ligne : les données ne se mettent plus à jour/u
    );

    goOnline();
    expect(screen.getByRole('status').textContent).toMatch(
      /^Connexion rétablie/u
    );

    act(() => {
      vi.advanceTimersByTime(RESTORED_NOTICE_MS);
    });
    expect(screen.getByRole('status').textContent).toBe('');
  });

  it('starts offline when the page loads without network', () => {
    setNetwork(false);
    render(<ConnectionBanner />);

    expect(screen.getByRole('status').textContent).toMatch(/^Hors ligne/u);
  });

  it('ignores an online event that follows no outage', () => {
    render(<ConnectionBanner />);

    goOnline();

    expect(screen.getByRole('status').textContent).toBe('');
  });

  it('keeps warning if the network drops again during the notice', () => {
    render(<ConnectionBanner />);
    goOffline();
    goOnline();

    goOffline();
    act(() => {
      vi.advanceTimersByTime(RESTORED_NOTICE_MS);
    });

    expect(screen.getByRole('status').textContent).toMatch(/^Hors ligne/u);
  });
});
