// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { useAuthStore, useUserStore } from '@/entities/user';

import { LabOnboarding } from '..';

function signIn(id: number) {
  useAuthStore.setState({
    isAuthenticated: true,
    user: {
      id,
      email: 'lab@example.test',
      username: 'lab',
      display_name: 'Lab',
      created_at: '2026-12-08T00:00:00Z',
      email_verified: true,
    },
  });
}

function Workspace({ ready }: { readonly ready: boolean }) {
  return (
    <main tabIndex={-1}>
      <LabOnboarding ready={ready} editing={false} />
      <button
        type="button"
        data-lab-tour-target="launch"
        data-lab-tour-block-reason="Crée ou importe une stratégie pour lancer un backtest."
      >
        Lancer
      </button>
    </main>
  );
}

function openHelp() {
  const help = screen.getByRole('button', { name: 'Aide' });
  fireEvent.click(help);
  fireEvent.click(
    screen.getByRole('button', { name: 'Revoir le tutoriel du Lab' })
  );
  return help;
}

describe('Lab onboarding', () => {
  beforeEach(() => {
    localStorage.clear();
    useUserStore.getState().resetPreferences();
    signIn(41);
  });

  afterEach(cleanup);

  it('waits until the workspace and a blocking dialog are ready', async () => {
    const view = render(<Workspace ready={false} />);
    expect(screen.queryByRole('dialog')).toBeNull();

    const blockingDialog = document.createElement('dialog');
    blockingDialog.setAttribute('open', '');
    screen.getByRole('main').append(blockingDialog);
    view.rerender(<Workspace ready />);
    expect(
      screen.queryByRole('dialog', { name: 'Bienvenue dans le Lab' })
    ).toBeNull();

    blockingDialog.remove();
    await screen.findByRole('dialog', { name: 'Bienvenue dans le Lab' });
  });

  it('completes each account independently and restores focus after replay', () => {
    const view = render(<Workspace ready />);
    const tour = screen.getByRole('dialog');
    const next = within(tour).getByRole('button', { name: 'Suivant' });
    const previous = within(tour).getByRole('button', { name: 'Précédent' });
    expect(document.activeElement).toBe(next);
    fireEvent.click(next);
    fireEvent.click(previous);
    expect(within(tour).getByText('Étape 1 sur 4')).toBeDefined();

    fireEvent.click(next);
    fireEvent.click(next);
    fireEvent.click(next);
    expect(
      within(tour).getByText(
        'Crée ou importe une stratégie pour lancer un backtest.'
      )
    ).toBeDefined();
    fireEvent.click(within(tour).getByRole('button', { name: 'Terminer' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(useUserStore.getState().hasCompletedOnboarding).toEqual({
      41: true,
    });

    view.unmount();
    render(<Workspace ready />);
    expect(screen.queryByRole('dialog')).toBeNull();

    const help = openHelp();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(help);

    act(() => signIn(42));
    expect(
      screen.getByRole('dialog', { name: 'Bienvenue dans le Lab' })
    ).toBeDefined();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(useUserStore.getState().hasCompletedOnboarding).toEqual({
      41: true,
      42: true,
    });

    act(() => signIn(41));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('keeps navigation available when a target is missing', async () => {
    render(<Workspace ready />);
    const tour = screen.getByRole('dialog');
    await waitFor(() =>
      expect(within(tour).getByText(/Le repère est hors de vue/)).toBeDefined()
    );
    fireEvent.click(within(tour).getByRole('button', { name: 'Passer' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
