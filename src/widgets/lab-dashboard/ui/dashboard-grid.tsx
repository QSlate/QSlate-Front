'use client';

import 'react-grid-layout/css/styles.css';

import { type ComponentProps, type Ref, useState } from 'react';
import {
  GridLayout,
  type Layout,
  type LayoutItem,
  type ResizeHandleAxis,
  useContainerWidth,
} from 'react-grid-layout';

import {
  findLabWidget,
  isCustomWidgetType,
  type LabWidgetType,
  widgetIdOf,
} from '@/entities/widget';
import {
  CustomWidgetCurve,
  type DashboardLayout,
  fromGridLayout,
  GRID_COLUMNS,
  moveDashboardWidget,
  resizeDashboardWidget,
  useCustomWidget,
} from '@/features/customize-lab';
import { cn } from '@/shared/lib/class-names';

import type { WidgetComponents } from '../model/types';
import { GRIP_CLASS, WidgetCard } from './widget-card';

export const ROW_HEIGHT = 44;
const MARGIN = 12;
/** Minimum width of the two-dimensional grid. Reading mode stacks below it. */
const STACK_BELOW_PX = 768;

export interface DashboardGridProps {
  readonly layout: DashboardLayout;
  readonly editing: boolean;
  readonly components: WidgetComponents;
  readonly versions?: ReadonlyMap<string, string> | undefined;
  readonly onChange: (layout: DashboardLayout) => void;
  readonly onRemove: (type: LabWidgetType) => void;
  /** The last widget was removed: the caller decides where the focus goes. */
  readonly onEmptied?: (() => void) | undefined;
}

function toGrid(layout: DashboardLayout, editing: boolean): Layout {
  return layout.map((item) => {
    const widget = findLabWidget(item.i);
    return {
      ...item,
      minW: widget?.minSize.w ?? 1,
      minH: widget?.minSize.h ?? 1,
      static: !editing,
    };
  });
}

/**
 * Resize corner. A render function (not an element) so react-resizable's
 * ref and mouse/touch handlers land on the DOM node itself.
 */
export function renderResizeCorner(
  axis: ResizeHandleAxis,
  ref: Ref<HTMLElement>
) {
  return (
    <span
      ref={ref}
      aria-hidden="true"
      className={cn(
        'react-resizable-handle',
        `react-resizable-handle-${axis}`,
        'qs-resize-corner z-[3] touch-none rounded-br-[5px] border-b-[2.5px] border-r-[2.5px] border-brand'
      )}
    />
  );
}

function FormulaCard({
  id,
  version,
  ...props
}: Omit<ComponentProps<typeof WidgetCard>, 'children'> & {
  readonly id: string;
  readonly version?: string | undefined;
}) {
  const detail = useCustomWidget(id);
  const definition = detail.data;
  const description = definition?.configuration.description;
  const widget = {
    ...props.widget,
    title: definition?.name ?? props.widget.title,
    description:
      (typeof description === 'string' && description) ||
      props.widget.description,
  };
  return (
    <WidgetCard {...props} widget={widget}>
      {definition && (!version || version === definition.version_id) ? (
        <CustomWidgetCurve widget={definition} />
      ) : (
        <p className="text-xs text-fg-2">
          {detail.isLoading
            ? 'Chargement du widget…'
            : 'Version du widget indisponible.'}
        </p>
      )}
    </WidgetCard>
  );
}

/** react-grid-layout dashboard: drag by the grip, resize by the corner. */
export function DashboardGrid({
  layout,
  editing,
  components,
  versions,
  onChange,
  onRemove,
  onEmptied,
}: DashboardGridProps) {
  const { width, containerRef, mounted } = useContainerWidth({
    measureBeforeMount: true,
  });
  const [resizing, setResizing] = useState<LayoutItem | null>(null);

  const ordered = [...layout].sort((a, b) => a.y - b.y || a.x - b.x);

  // The removed card took the focused control with it: hand the focus to
  // the next widget's grip (or the previous one), so it is never lost.
  const remove = (type: LabWidgetType) => {
    const index = ordered.findIndex((item) => item.i === type);
    const neighbour = (ordered[index + 1] ?? ordered[index - 1])?.i;
    onRemove(type);
    requestAnimationFrame(() => {
      const grip = [
        ...(containerRef.current?.querySelectorAll<HTMLElement>(
          '[data-widget-grip]'
        ) ?? []),
      ].find((element) => element.dataset.widgetGrip === neighbour);
      if (grip) grip.focus();
      else onEmptied?.();
    });
  };
  const narrow = mounted && width < STACK_BELOW_PX;
  const gridWidth = Math.max(width, STACK_BELOW_PX);

  const card = (type: LabWidgetType, badge: string | null) => {
    const widget = findLabWidget(type);
    if (!widget) return null;
    const props: Omit<ComponentProps<typeof WidgetCard>, 'children'> = {
      widget,
      editing,
      sizeBadge: badge,
      onRemove: () => remove(type),
      onKeyboardChange: (kind, dx, dy) =>
        onChange(
          kind === 'move'
            ? moveDashboardWidget(layout, type, dx, dy)
            : resizeDashboardWidget(layout, type, dx, dy)
        ),
    };
    if (isCustomWidgetType(type))
      return (
        <FormulaCard
          {...props}
          id={widgetIdOf(type)}
          version={versions?.get(type)}
        />
      );
    const Content = components[type];
    return (
      <WidgetCard {...props}>
        <Content />
      </WidgetCard>
    );
  };

  return (
    <div
      ref={containerRef}
      data-lab-tour-grid-scroll={narrow && editing ? '' : undefined}
      className={cn(
        'relative w-full',
        narrow && editing && 'overflow-x-auto overscroll-x-contain'
      )}
    >
      {narrow && editing && (
        <p className="sticky left-0 mb-2 text-xs text-fg-2">
          Fais défiler la grille horizontalement pour atteindre les autres
          widgets.
        </p>
      )}
      {narrow && !editing ? (
        <div className="flex flex-col gap-3">
          {ordered.map((item) => (
            <div
              key={item.i}
              // Mobile keeps each widget's height in rows.
              style={{ height: item.h * ROW_HEIGHT + (item.h - 1) * MARGIN }}
            >
              {card(item.i, null)}
            </div>
          ))}
        </div>
      ) : mounted && width > 0 ? (
        <GridLayout
          width={gridWidth}
          style={{ width: gridWidth }}
          layout={toGrid(layout, editing)}
          gridConfig={{
            cols: GRID_COLUMNS,
            rowHeight: ROW_HEIGHT,
            margin: [MARGIN, MARGIN],
            containerPadding: [0, 0],
          }}
          dragConfig={{
            enabled: editing,
            handle: `.${GRIP_CLASS}`,
            threshold: 3,
          }}
          resizeConfig={{
            enabled: editing,
            handles: ['se'],
            handleComponent: renderResizeCorner,
          }}
          onDragStop={(next) => onChange(fromGridLayout(next))}
          onResize={(_layout, _old, item) => setResizing(item)}
          onResizeStop={(next) => {
            setResizing(null);
            onChange(fromGridLayout(next));
          }}
          className={cn(editing && 'qs-dashboard-editing')}
        >
          {layout.map((item) => {
            const live = resizing?.i === item.i ? resizing : item;
            return (
              <div key={item.i} className="min-h-0 min-w-0">
                {card(item.i, `${live.w} × ${live.h}`)}
              </div>
            );
          })}
        </GridLayout>
      ) : null}
    </div>
  );
}
