// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ErrorBoundary } from '..';

let broken = true;

function Flaky({ label }: { readonly label: string }) {
  if (broken) throw new Error(`${label} failed`);
  return <p>{label} ready</p>;
}

function renderBoundary(resetKey: string, onError = vi.fn()) {
  return render(
    <ErrorBoundary
      resetKey={resetKey}
      onError={onError}
      fallback={({ error, reset }) => (
        <div role="alert">
          {error.message}
          <button type="button" onClick={reset}>
            Retry
          </button>
        </div>
      )}
    >
      <Flaky label={resetKey} />
    </ErrorBoundary>
  );
}

beforeEach(() => {
  broken = true;
  // React logs caught render errors; keep the test output readable.
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('ErrorBoundary', () => {
  it('shows the fallback and reports the error', () => {
    const onError = vi.fn();
    renderBoundary('chart', onError);

    expect(screen.getByRole('alert').textContent).toContain('chart failed');
    expect(onError).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'chart failed' }),
      expect.objectContaining({ componentStack: expect.any(String) })
    );
  });

  it('renders the children again on retry', () => {
    renderBoundary('chart');
    broken = false;

    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    expect(screen.getByText('chart ready')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('clears the error when the reset key changes', () => {
    const { rerender } = renderBoundary('chart');
    broken = false;

    rerender(
      <ErrorBoundary resetKey="table" fallback={() => <div role="alert" />}>
        <Flaky label="table" />
      </ErrorBoundary>
    );

    expect(screen.getByText('table ready')).toBeTruthy();
  });
});
