// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useRiskConsentStore } from '@/entities/legal';

import { RiskAcknowledgmentDialog } from '..';

const showModal = vi.fn(function (this: HTMLDialogElement) {
  this.open = true;
});
const close = vi.fn(function (this: HTMLDialogElement) {
  this.open = false;
});

beforeEach(() => {
  localStorage.clear();
  useRiskConsentStore.getState().reset();
  Object.defineProperties(HTMLDialogElement.prototype, {
    showModal: { configurable: true, value: showModal },
    close: { configurable: true, value: close },
  });
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function renderDialog() {
  const onAccept = vi.fn();
  const onClose = vi.fn();
  render(<RiskAcknowledgmentDialog onAccept={onAccept} onClose={onClose} />);
  return { onAccept, onClose };
}

describe('RiskAcknowledgmentDialog', () => {
  it('keeps the confirm button disabled until the warning is acknowledged', () => {
    const { onAccept } = renderDialog();

    expect(
      screen.getByRole('dialog', { name: 'Avertissement sur les risques' })
    ).toBeDefined();
    const confirm = screen.getByRole('button', {
      name: 'Accepter et continuer',
    });
    expect(confirm.hasAttribute('disabled')).toBe(true);

    fireEvent.click(confirm);
    expect(onAccept).not.toHaveBeenCalled();

    fireEvent.click(
      screen.getByRole('checkbox', { name: /J'ai lu et compris/ })
    );
    expect(confirm.hasAttribute('disabled')).toBe(false);

    fireEvent.click(confirm);
    expect(onAccept).toHaveBeenCalledTimes(1);
  });

  it('closes without accepting', () => {
    const { onAccept, onClose } = renderDialog();

    fireEvent.click(screen.getAllByRole('button', { name: 'Annuler' })[0]!);

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onAccept).not.toHaveBeenCalled();
  });

  it('translates the whole notice to English', () => {
    renderDialog();

    fireEvent.click(screen.getByRole('button', { name: 'English' }));

    expect(screen.getByRole('dialog', { name: 'Risk warning' })).toBeDefined();
    expect(
      screen.getByRole('checkbox', { name: /I have read and understood/ })
    ).toBeDefined();
    expect(
      screen.getByRole('button', { name: 'Accept and continue' })
    ).toBeDefined();
  });
});
