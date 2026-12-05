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
import { createRef, useState } from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { useReplayCursorStore } from '@/entities/backtest';
import { findLabWidget, type LabWidgetType } from '@/entities/widget';
import {
  addDashboardWidget,
  type DashboardLayout,
  DEFAULT_DASHBOARD_LAYOUT,
  removeDashboardWidget,
} from '@/features/customize-lab';

import type { WidgetComponents } from '../model/types';
import { DashboardGrid, renderResizeCorner } from '../ui/dashboard-grid';

function Empty() {
  return null;
}

const COMPONENTS: WidgetComponents = {
  'net-return': Empty,
  'max-drawdown': Empty,
  sharpe: Empty,
  'win-rate': Empty,
  'capital-chart': Empty,
  'price-chart': Empty,
  replay: Empty,
  drawdowns: Empty,
  'monthly-returns': Empty,
  'trade-distribution': Empty,
  trades: Empty,
  'formula-editor': Empty,
};

beforeAll(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
  );
  // jsdom has no layout: give the grid a desktop width.
  Object.defineProperty(HTMLElement.prototype, 'offsetWidth', {
    configurable: true,
    get: () => 1200,
  });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('renderResizeCorner', () => {
  it('attaches react-resizable ref and axis class to the DOM handle', () => {
    const ref = createRef<HTMLElement>();
    render(<div>{renderResizeCorner('se', ref)}</div>);
    expect(ref.current).toBeInstanceOf(HTMLSpanElement);
    expect(ref.current?.className).toContain('react-resizable-handle-se');
  });
});

describe('DashboardGrid', () => {
  it('stacks narrow dashboards for reading and exposes their handles when editing', async () => {
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(340);
    const props = {
      layout: DEFAULT_DASHBOARD_LAYOUT,
      components: COMPONENTS,
      onChange: vi.fn(),
      onRemove: vi.fn(),
    };
    const { container, rerender, queryAllByRole } = render(
      <DashboardGrid {...props} editing={false} />
    );
    const grips = () => queryAllByRole('button', { name: /^Déplacer / });
    await waitFor(() =>
      expect(queryAllByRole('region')).toHaveLength(props.layout.length)
    );
    expect(container.querySelector('.react-grid-layout')).toBeNull();
    expect(grips()).toHaveLength(0);

    rerender(<DashboardGrid {...props} editing />);
    await waitFor(() => expect(grips()).toHaveLength(props.layout.length));
    expect(
      container.querySelectorAll('.react-resizable-handle-se')
    ).toHaveLength(props.layout.length);
    rerender(<DashboardGrid {...props} editing={false} />);
    expect(grips()).toHaveLength(0);
    expect(container.querySelector('.react-grid-layout')).toBeNull();
  });

  it('renders one live resize handle per widget while editing', async () => {
    const { container } = render(
      <DashboardGrid
        layout={DEFAULT_DASHBOARD_LAYOUT}
        editing
        components={COMPONENTS}
        onChange={vi.fn()}
        onRemove={vi.fn<(type: LabWidgetType) => void>()}
      />
    );
    await waitFor(() =>
      expect(
        container.querySelectorAll('.react-resizable-handle-se')
      ).toHaveLength(DEFAULT_DASHBOARD_LAYOUT.length)
    );
  });

  it('isolates a crashing widget behind a retry card', () => {
    let broken = true;
    function Crashing(): null {
      if (broken) throw new Error('boom');
      return null;
    }
    function Healthy() {
      return <p>Capital OK</p>;
    }
    // React logs caught render errors; keep the test output readable.
    vi.spyOn(console, 'error').mockImplementation(() => {});

    render(
      <DashboardGrid
        layout={DEFAULT_DASHBOARD_LAYOUT}
        editing={false}
        components={{
          ...COMPONENTS,
          sharpe: Crashing,
          'capital-chart': Healthy,
        }}
        onChange={vi.fn()}
        onRemove={vi.fn<(type: LabWidgetType) => void>()}
      />
    );

    const alert = screen.getByRole('alert');
    expect(alert.textContent).toContain('a rencontré une erreur');
    expect(screen.getByText('Capital OK')).toBeTruthy();

    broken = false;
    fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }));
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByText('Capital OK')).toBeTruthy();
  });

  it('flags the widgets that follow the replay and lets the user leave it', () => {
    render(
      <DashboardGrid
        layout={DEFAULT_DASHBOARD_LAYOUT}
        editing={false}
        components={COMPONENTS}
        onChange={vi.fn()}
        onRemove={vi.fn<(type: LabWidgetType) => void>()}
      />
    );
    expect(
      screen.queryByRole('button', { name: 'Quitter le replay' })
    ).toBeNull();

    act(() =>
      useReplayCursorStore.getState().publish({
        backtestId: 'bt',
        time: Date.UTC(2025, 2, 18, 14) / 1_000,
        playing: true,
      })
    );

    const capital = screen.getByRole('region', { name: 'Capital' });
    expect(capital.textContent).toContain('18 mars 25');
    for (const item of DEFAULT_DASHBOARD_LAYOUT) {
      const widget = findLabWidget(item.i);
      if (!widget) continue;
      const card = screen.getByRole('region', { name: widget.title });
      expect(
        within(card).queryByRole('button', { name: 'Quitter le replay' }) !==
          null
      ).toBe(widget.followsReplay === true);
    }

    const leaveButtons = screen.getAllByRole('button', {
      name: 'Quitter le replay',
    });
    const [first] = leaveButtons;
    if (!first) throw new Error('chip');
    fireEvent.click(first);
    expect(useReplayCursorStore.getState().cursor).toBeNull();
    expect(
      screen.queryByRole('button', { name: 'Quitter le replay' })
    ).toBeNull();
  });

  describe('focus after a removal', () => {
    function Harness({
      initial,
      onEmptied,
    }: {
      readonly initial: DashboardLayout;
      readonly onEmptied: () => void;
    }) {
      const [layout, setLayout] = useState(initial);
      return (
        <DashboardGrid
          layout={layout}
          editing
          components={COMPONENTS}
          onChange={setLayout}
          onRemove={(type) =>
            setLayout((current) => removeDashboardWidget(current, type))
          }
          onEmptied={onEmptied}
        />
      );
    }

    it('moves the focus to the next widget once one is removed', async () => {
      const onEmptied = vi.fn();
      render(
        <Harness
          initial={addDashboardWidget(
            addDashboardWidget([], 'sharpe'),
            'trades'
          )}
          onEmptied={onEmptied}
        />
      );
      const grip = await screen.findByRole('button', {
        name: 'Déplacer Ratio de Sharpe',
      });
      grip.focus();
      fireEvent.keyDown(grip, { key: 'Delete' });

      await waitFor(() =>
        expect(document.activeElement?.getAttribute('aria-label')).toBe(
          'Déplacer Trades'
        )
      );
      expect(onEmptied).not.toHaveBeenCalled();
    });

    it('lets the caller take the focus once the grid is empty', async () => {
      const onEmptied = vi.fn();
      render(
        <Harness
          initial={addDashboardWidget([], 'sharpe')}
          onEmptied={onEmptied}
        />
      );
      fireEvent.click(
        await screen.findByRole('button', { name: 'Retirer Ratio de Sharpe' })
      );
      await waitFor(() => expect(onEmptied).toHaveBeenCalledTimes(1));
    });
  });
});
