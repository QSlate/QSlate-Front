import { describe, expect, it } from 'vitest';

import { placeCard } from '../model/position';

describe('Lab tutorial placement', () => {
  it('places the instruction to the right of a rail control', () => {
    const rail = { left: 2, top: 135, right: 72, bottom: 205 };
    expect(
      placeCard(
        { left: 0, top: 0, right: 1440, bottom: 900 },
        { width: 340, height: 174 },
        rail,
        'side'
      )
    ).toEqual({ left: 84, top: 135, spotlight: rail });
  });

  it('docks the phone card at the bottom and keeps the workspace visible above it', () => {
    const placement = placeCard(
      { left: 0, top: 0, right: 390, bottom: 844 },
      { width: 366, height: 200 },
      { left: 90, top: 260, right: 373, bottom: 838 },
      'start'
    );
    expect(placement).toEqual({
      left: 12,
      top: 632,
      spotlight: { left: 90, top: 260, right: 373, bottom: 620 },
    });
  });

  it('places the compact card above a control near the bottom', () => {
    const control = { left: 120, top: 742, right: 176, bottom: 776 };
    const placement = placeCard(
      { left: 0, top: 0, right: 390, bottom: 844 },
      { width: 366, height: 200 },
      control,
      'side'
    );
    expect(placement).toEqual({ left: 12, top: 530, spotlight: control });
  });
});
