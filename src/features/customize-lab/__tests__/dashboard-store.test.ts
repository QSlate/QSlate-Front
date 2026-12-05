// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';

import { customWidgetType } from '@/entities/widget';

import { addDashboardWidget } from '../model/dashboard-layout';
import { useDashboardStore } from '../model/dashboard-store';

const store = () => useDashboardStore.getState();
const CUSTOM = customWidgetType('w1');
const types = (layout: readonly { readonly i: string }[] | null | undefined) =>
  layout?.map((item) => item.i);

beforeEach(() => {
  localStorage.clear();
  useDashboardStore.setState({
    layouts: {},
    activeId: null,
    editBase: null,
    draft: null,
    catalogOpen: false,
  });
});

describe('useDashboardStore.dropWidget', () => {
  it('removes a widget from every saved layout and the edit session', () => {
    const withCustom = addDashboardWidget(
      addDashboardWidget([], 'sharpe'),
      CUSTOM
    );
    store().saveLayout('a', withCustom);
    store().saveLayout('b', addDashboardWidget([], CUSTOM));
    store().saveLayout('c', addDashboardWidget([], 'trades'));
    store().startEditing(withCustom);

    store().dropWidget(CUSTOM);

    expect(types(store().layouts.a)).toEqual(['sharpe']);
    expect(types(store().layouts.b)).toEqual([]);
    expect(types(store().layouts.c)).toEqual(['trades']);
    expect(types(store().editBase)).toEqual(['sharpe']);
    expect(types(store().draft)).toEqual(['sharpe']);
  });

  it('keeps layouts that do not hold the widget as they are', () => {
    const layout = addDashboardWidget([], 'trades');
    store().saveLayout('a', layout);
    store().dropWidget(CUSTOM);
    expect(store().layouts.a).toBe(layout);
    expect(store().draft).toBeNull();
  });
});
