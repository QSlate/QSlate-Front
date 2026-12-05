// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';

import { INDICATOR_COLORS, MAX_INDICATORS } from '@/entities/indicator';

import { INDICATOR_STORAGE_KEY, useIndicatorStore } from '..';

const store = () => useIndicatorStore.getState();

beforeEach(() => {
  localStorage.clear();
  store().reset();
});

describe('useIndicatorStore', () => {
  it('starts without layers', () => {
    expect(store().indicators).toEqual([]);
  });

  it('adds layers with distinct colors', () => {
    store().add('sma');
    store().add('rsi');
    const [sma, rsi] = store().indicators;
    expect(sma).toMatchObject({ kind: 'sma', period: 20, visible: true });
    expect(rsi).toMatchObject({ kind: 'rsi', period: 14 });
    expect(sma?.color).toBe(INDICATOR_COLORS[0].value);
    expect(rsi?.color).toBe(INDICATOR_COLORS[1].value);
  });

  it('adds a formula once, in its own pane', () => {
    store().addFormula('w1', 'Amplitude');
    store().addFormula('w1', 'Amplitude');
    expect(store().indicators).toHaveLength(1);
    expect(store().indicators[0]).toMatchObject({
      kind: 'formula',
      widgetId: 'w1',
      pane: 'separate',
    });
  });

  it('updates only the fields that apply to the layer', () => {
    store().add('bollinger');
    store().add('sma');
    const [bands, sma] = store().indicators;
    if (!bands || !sma) throw new Error('layers');

    store().update(bands.id, { period: 30, deviations: 2.5, visible: false });
    store().update(sma.id, { deviations: 3, pane: 'separate', lineWidth: 3 });

    expect(store().indicators[0]).toMatchObject({
      kind: 'bollinger',
      period: 30,
      deviations: 2.5,
      visible: false,
    });
    expect(store().indicators[1]).toEqual({ ...sma, lineWidth: 3 });
  });

  it('removes a layer and stops at the maximum', () => {
    for (let index = 0; index < MAX_INDICATORS + 2; index += 1)
      store().add('ema');
    expect(store().indicators).toHaveLength(MAX_INDICATORS);

    const [first] = store().indicators;
    if (!first) throw new Error('layer');
    store().remove(first.id);
    expect(store().indicators).toHaveLength(MAX_INDICATORS - 1);
  });

  it('removes the layers of a deleted custom widget only', () => {
    store().addFormula('w1', 'Amplitude');
    store().add('sma');
    store().addFormula('w2', 'Variation');
    store().removeFormula('w1');
    expect(
      store().indicators.map((layer) =>
        layer.kind === 'formula' ? layer.widgetId : layer.kind
      )
    ).toEqual(['sma', 'w2']);
  });

  it('persists layers and drops corrupted ones on hydration', async () => {
    store().add('sma');
    expect(
      JSON.parse(localStorage.getItem(INDICATOR_STORAGE_KEY) ?? '{}').state
        .indicators
    ).toHaveLength(1);

    localStorage.setItem(
      INDICATOR_STORAGE_KEY,
      JSON.stringify({
        state: {
          indicators: [
            { id: 'ok', kind: 'rsi', period: 21 },
            { id: 'bad', kind: 'rsi', period: -4 },
          ],
        },
        version: 1,
      })
    );
    await useIndicatorStore.persist.rehydrate();

    expect(store().indicators.map((layer) => layer.id)).toEqual(['ok']);
  });
});
