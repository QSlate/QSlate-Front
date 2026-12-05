// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';

import {
  DEFAULT_FORMULA,
  FORMULA_DRAFT_STORAGE_KEY,
  useFormulaDraftStore,
} from '../model/formula-draft-store';

const store = () => useFormulaDraftStore.getState();

beforeEach(() => {
  localStorage.clear();
  useFormulaDraftStore.setState({
    source: DEFAULT_FORMULA,
    applied: null,
    onChart: true,
    pane: 'separate',
  });
});

describe('useFormulaDraftStore', () => {
  it('starts on the default formula, not run yet', () => {
    expect(store()).toMatchObject({
      source: DEFAULT_FORMULA,
      applied: null,
      onChart: true,
      pane: 'separate',
    });
  });

  it('runs the edited formula and reverts edits to the last run', () => {
    store().edit('close - open');
    expect(store().applied).toBeNull();
    store().run();
    expect(store().applied).toBe('close - open');

    store().edit('close - ');
    store().revert();
    expect(store().source).toBe('close - open');
  });

  it('reverts to the default formula before any run', () => {
    store().edit('volume');
    store().revert();
    expect(store().source).toBe(DEFAULT_FORMULA);
  });

  it('caps the source length', () => {
    store().edit('1+'.repeat(5_000));
    expect(store().source).toHaveLength(4_096);
  });

  it('persists and repairs the draft on hydration', async () => {
    store().setPane('price');
    expect(
      JSON.parse(localStorage.getItem(FORMULA_DRAFT_STORAGE_KEY) ?? '{}').state
        .pane
    ).toBe('price');

    localStorage.setItem(
      FORMULA_DRAFT_STORAGE_KEY,
      JSON.stringify({
        state: { source: 42, applied: 'high', onChart: 'yes', pane: 'left' },
        version: 1,
      })
    );
    await useFormulaDraftStore.persist.rehydrate();

    expect(store()).toMatchObject({
      source: DEFAULT_FORMULA,
      applied: 'high',
      onChart: true,
      pane: 'separate',
    });
  });
});
