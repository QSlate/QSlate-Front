// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import LabError from '../error';

afterEach(() => {
  cleanup();
});

describe('Lab error page', () => {
  it('explains the crash, keeps data reassurance and offers a retry', () => {
    const reset = vi.fn();
    render(
      <LabError
        error={Object.assign(new Error('boom'), { digest: 'abc123' })}
        reset={reset}
      />
    );

    expect(
      screen.getByRole('heading', {
        name: "Cette page n'a pas pu s'afficher",
      })
    ).toBeTruthy();
    expect(screen.getByText('Référence : abc123')).toBeTruthy();
    expect(screen.queryByText('boom')).toBeNull();
    expect(
      screen.getByRole('link', { name: 'Retour au Lab' }).getAttribute('href')
    ).toBe('/lab');

    fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }));
    expect(reset).toHaveBeenCalledTimes(1);
  });
});
