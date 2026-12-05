// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { INDICATOR_COLORS } from '@/entities/indicator';

import { IndicatorsDrawer, useIndicatorStore } from '..';

const showModal = vi.fn(function (this: HTMLDialogElement) {
  this.open = true;
});
const close = vi.fn(function (this: HTMLDialogElement) {
  this.open = false;
});

beforeEach(() => {
  Object.defineProperties(HTMLDialogElement.prototype, {
    showModal: { configurable: true, value: showModal },
    close: { configurable: true, value: close },
  });
  localStorage.clear();
  useIndicatorStore.getState().reset();
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function renderDrawer(
  problems: Readonly<Record<string, string>> = {},
  formulas = [{ id: 'w1', name: 'Amplitude' }]
) {
  render(
    <IndicatorsDrawer
      open
      onClose={vi.fn()}
      formulas={formulas}
      problems={problems}
    />
  );
}

const layers = () => useIndicatorStore.getState().indicators;

describe('IndicatorsDrawer', () => {
  it('adds built-in indicators and formulas', () => {
    renderDrawer();
    expect(screen.getByText('Aucun indicateur pour l’instant.')).toBeTruthy();

    fireEvent.click(
      screen.getByRole('button', { name: 'Ajouter : Moyenne mobile simple' })
    );
    fireEvent.click(
      screen.getByRole('button', { name: 'Ajouter la formule Amplitude' })
    );

    expect(layers().map((layer) => layer.kind)).toEqual(['sma', 'formula']);
    expect(
      screen
        .getByRole('button', {
          name: 'Amplitude est déjà sur le graphique',
        })
        .hasAttribute('disabled')
    ).toBe(true);
  });

  it('shows, hides and removes a layer', () => {
    useIndicatorStore.getState().add('rsi');
    renderDrawer();

    fireEvent.click(screen.getByRole('switch', { name: 'Afficher RSI 14' }));
    expect(layers()[0]?.visible).toBe(false);

    fireEvent.click(screen.getByRole('button', { name: 'Retirer RSI 14' }));
    expect(layers()).toEqual([]);
  });

  it('only applies a valid period and explains the bounds', () => {
    useIndicatorStore.getState().add('sma');
    renderDrawer();
    const period = screen.getByLabelText('Période de SMA 20');

    fireEvent.change(period, { target: { value: '1' } });
    expect(layers()[0]).toMatchObject({ period: 20 });
    expect(period.getAttribute('aria-invalid')).toBe('true');
    expect(screen.getByText('Entier de 2 à 500.')).toBeTruthy();

    fireEvent.change(period, { target: { value: '50' } });
    expect(layers()[0]).toMatchObject({ period: 50 });
  });

  it('changes the color, line style and width', () => {
    useIndicatorStore.getState().add('ema');
    renderDrawer();
    const [, violet] = INDICATOR_COLORS;

    fireEvent.click(screen.getByRole('radio', { name: violet.label }));
    fireEvent.click(screen.getByRole('button', { name: 'Pointillé' }));
    fireEvent.click(screen.getByRole('button', { name: '3' }));

    expect(layers()[0]).toMatchObject({
      color: violet.value,
      lineStyle: 'dashed',
      lineWidth: 3,
    });
  });

  it('moves a formula onto the price and reports why it cannot be drawn', () => {
    useIndicatorStore.getState().addFormula('w1', 'Amplitude');
    const [formula] = layers();
    if (!formula) throw new Error('layer');
    renderDrawer({ [formula.id]: 'Formule introuvable.' });

    const card = screen
      .getByRole('switch', { name: 'Afficher Amplitude' })
      .closest('li');
    if (!card) throw new Error('card');
    expect(within(card).getByRole('alert').textContent).toBe(
      'Formule introuvable.'
    );
    fireEvent.click(within(card).getByRole('button', { name: 'Sur le prix' }));
    expect(layers()[0]).toMatchObject({ pane: 'price' });
  });
});
