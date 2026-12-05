// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';

import {
  MAX_RECENT_DATASETS,
  RECENT_DATASETS_STORAGE_KEY,
  useRecentDatasetsStore,
} from '..';

const store = () => useRecentDatasetsStore.getState();

beforeEach(() => {
  localStorage.clear();
  useRecentDatasetsStore.setState({ recent: {} });
});

describe('useRecentDatasetsStore', () => {
  it('starts empty', () => {
    expect(store().recent).toEqual({});
  });

  it('keeps the latest pick first, once, per user', () => {
    store().remember('1', 'a');
    store().remember('1', 'b');
    store().remember('1', 'a');
    store().remember('2', 'c');
    expect(store().recent).toEqual({ '1': ['a', 'b'], '2': ['c'] });
  });

  it('keeps the last five picks', () => {
    for (const id of ['a', 'b', 'c', 'd', 'e', 'f']) store().remember('1', id);
    expect(store().recent['1']).toEqual(['f', 'e', 'd', 'c', 'b']);
    expect(store().recent['1']).toHaveLength(MAX_RECENT_DATASETS);
  });

  it('persists picks and cleans corrupted ones on hydration', async () => {
    store().remember('1', 'a');
    expect(
      JSON.parse(localStorage.getItem(RECENT_DATASETS_STORAGE_KEY) ?? '{}')
        .state
    ).toEqual({ recent: { '1': ['a'] } });

    localStorage.setItem(
      RECENT_DATASETS_STORAGE_KEY,
      JSON.stringify({
        state: { recent: { '1': ['x', 7, '', 'x', 'y'], '2': 'oops' } },
        version: 1,
      })
    );
    await useRecentDatasetsStore.persist.rehydrate();
    expect(store().recent).toEqual({ '1': ['x', 'y'], '2': [] });
  });
});
