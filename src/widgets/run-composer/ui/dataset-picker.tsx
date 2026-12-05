'use client';

import { Check, ChevronDown, Database, Search } from 'lucide-react';
import {
  type KeyboardEvent,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';

import {
  ASSET_CLASS_LABELS,
  ASSET_CLASSES,
  type AssetClass,
  assetClassOf,
  formatDatasetLabel,
  MAX_SYMBOL_QUERY_LENGTH,
  type RunDataset,
  useSymbolSearch,
} from '@/entities/dataset';
import { cn } from '@/shared/lib/class-names';
import { consumeEscape } from '@/shared/lib/dom';
import { useDebouncedValue } from '@/shared/lib/timing';
import { SegmentedControl, Skeleton } from '@/shared/ui';

import { TOKEN_CLASS } from './composer-token';

/** Pause after the last keystroke before Market Data is queried. */
const SEARCH_DEBOUNCE_MS = 250;
const POPUP_WIDTH = 340;
const VIEWPORT_MARGIN = 12;

interface PopupPosition {
  readonly top: number;
  readonly left: number;
}

type ClassFilter = 'all' | AssetClass;

function isClassFilter(value: string): value is ClassFilter {
  return value === 'all' || ASSET_CLASSES.some((item) => item === value);
}

interface Section {
  readonly label: string;
  readonly items: readonly RunDataset[];
}

/** "Récents" first (outside a search), then public and own datasets. */
function sectionsOf(
  items: readonly RunDataset[],
  recent: readonly RunDataset[]
): readonly Section[] {
  const recentIds = new Set(recent.map((item) => item.id));
  const rest = items.filter((item) => !recentIds.has(item.id));
  return [
    { label: 'Récents', items: recent },
    {
      label: 'Données publiques',
      items: rest.filter((item) => item.source === 'public'),
    },
    {
      label: 'Mes données',
      items: rest.filter((item) => item.source === 'custom'),
    },
  ].filter((section) => section.items.length > 0);
}

/** Popup coordinates under the token, kept inside the viewport. */
function popupPosition(anchor: DOMRect, viewportWidth: number): PopupPosition {
  return {
    top: anchor.bottom + 8,
    left: Math.max(
      VIEWPORT_MARGIN,
      Math.min(anchor.left, viewportWidth - POPUP_WIDTH - VIEWPORT_MARGIN)
    ),
  };
}

function resultsLabel(count: number): string {
  if (count === 0) return 'Aucun résultat';
  return `${count} résultat${count > 1 ? 's' : ''}`;
}

interface DatasetPickerProps {
  readonly datasets: readonly RunDataset[];
  readonly recent: readonly RunDataset[];
  readonly dataset: RunDataset | null;
  /** The dataset list is still loading. */
  readonly loading: boolean;
  /** The stored dataset no longer exists in the list. */
  readonly missing: boolean;
  readonly disabled: boolean;
  readonly onSelect: (datasetId: string) => void;
}

/**
 * "Données" token of the composer: opens a search (Market Data, debounced),
 * an asset-class filter and the recent datasets, browsed with the arrows.
 */
export function DatasetPicker({
  datasets,
  recent,
  dataset,
  loading,
  missing,
  disabled,
  onSelect,
}: DatasetPickerProps) {
  const popupId = useId();
  const listId = useId();
  const root = useRef<HTMLSpanElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const popup = useRef<HTMLDivElement>(null);
  /** Where the open popup sits; null while closed. */
  const [position, setPosition] = useState<PopupPosition | null>(null);
  const open = position !== null;
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<ClassFilter>('all');
  const [active, setActive] = useState(0);

  const typed = query.trim();
  const searched = useDebouncedValue(typed, SEARCH_DEBOUNCE_MS);
  const search = useSymbolSearch(open ? searched : '');
  const searching = typed !== '';
  const pending = searching && (searched !== typed || search.isFetching);
  const found = search.data;
  const results = useMemo(() => {
    const source = searching ? (found ?? []) : datasets;
    return filter === 'all'
      ? source
      : source.filter((item) => assetClassOf(item) === filter);
  }, [datasets, filter, found, searching]);
  const sections = sectionsOf(
    results,
    searching || filter !== 'all' ? [] : recent
  );
  const options = sections.flatMap((section) => section.items);
  const classes = ASSET_CLASSES.filter((item) =>
    datasets.some((entry) => assetClassOf(entry) === item)
  );
  const showSkeleton =
    (loading && !searching) || (pending && search.data === undefined);
  const activeOption = options[Math.min(active, options.length - 1)];
  const optionId = (item: RunDataset) => `${listId}-${item.id}`;

  // The composer scrolls sideways on narrow screens, which would clip a
  // nested popup: it is rendered in <body>, fixed under the token, and
  // follows it on scroll and resize.
  useEffect(() => {
    if (!open) return;
    const follow = () => {
      const anchor = root.current?.getBoundingClientRect();
      if (anchor) setPosition(popupPosition(anchor, window.innerWidth));
    };
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (
        target instanceof Node &&
        (root.current?.contains(target) || popup.current?.contains(target))
      )
        return;
      setPosition(null);
    };
    window.addEventListener('resize', follow);
    window.addEventListener('scroll', follow, true);
    document.addEventListener('pointerdown', handlePointerDown);
    return () => {
      window.removeEventListener('resize', follow);
      window.removeEventListener('scroll', follow, true);
      document.removeEventListener('pointerdown', handlePointerDown);
    };
  }, [open]);

  useEffect(() => {
    if (open) input.current?.focus();
  }, [open]);

  const activeId = activeOption ? optionId(activeOption) : null;
  useEffect(() => {
    if (activeId)
      document.getElementById(activeId)?.scrollIntoView?.({ block: 'nearest' });
  }, [activeId]);

  function close(focusTrigger: boolean) {
    setPosition(null);
    setQuery('');
    setFilter('all');
    if (focusTrigger) trigger.current?.focus();
  }

  function choose(item: RunDataset) {
    onSelect(item.id);
    close(true);
  }

  /**
   * Escape closes from anywhere in the popup. Being a portal, it sits at
   * the end of the page: leaving it with Tab goes back to the token, so the
   * tab order of the composer is kept.
   */
  function handlePopupKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape') {
      consumeEscape(event.nativeEvent);
      close(true);
      return;
    }
    if (event.key !== 'Tab') return;
    const focusable = [
      ...(popup.current?.querySelectorAll<HTMLElement>('input, button') ?? []),
    ].filter((element) => element.tabIndex >= 0);
    if (event.shiftKey && event.target === focusable[0]) {
      event.preventDefault();
      close(true);
    } else if (!event.shiftKey && event.target === focusable.at(-1)) {
      // The default Tab then moves on from the token.
      close(true);
    }
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (options.length === 0) return;
      const step = event.key === 'ArrowDown' ? 1 : -1;
      setActive(
        (current) =>
          (Math.min(current, options.length - 1) + step + options.length) %
          options.length
      );
    } else if (event.key === 'Enter') {
      event.preventDefault();
      if (activeOption) choose(activeOption);
    }
  }

  const empty = !loading && datasets.length === 0;
  const current = loading
    ? 'Chargement…'
    : empty
      ? 'Aucune donnée prête'
      : missing || !dataset
        ? 'Sélection introuvable'
        : formatDatasetLabel(dataset);

  return (
    <span
      ref={root}
      className="relative"
      onBlur={(event) => {
        // The popup is a portal: focus moving into it stays in the picker.
        const next = event.relatedTarget;
        if (
          open &&
          !(
            next instanceof Node &&
            (root.current?.contains(next) || popup.current?.contains(next))
          )
        )
          close(false);
      }}
    >
      <span className={TOKEN_CLASS}>
        <span
          aria-hidden="true"
          className="grid size-6 place-items-center rounded-[7px] bg-[linear-gradient(135deg,#F59E0B,#EA580C)] text-white"
        >
          <Database size={12} strokeWidth={2.25} />
        </span>
        <button
          ref={trigger}
          type="button"
          aria-label={`Données : ${current}`}
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-controls={open ? popupId : undefined}
          aria-busy={loading || undefined}
          disabled={disabled || loading || empty}
          onClick={() => {
            if (open) close(false);
            else {
              setActive(0);
              const anchor = root.current?.getBoundingClientRect();
              if (anchor) setPosition(popupPosition(anchor, window.innerWidth));
            }
          }}
          className="flex cursor-pointer items-center gap-2 border-0 bg-transparent p-0 font-medium text-inherit outline-none disabled:cursor-not-allowed"
        >
          {loading ? (
            <Skeleton className="h-3 w-24" />
          ) : (
            <span
              className={cn(
                'max-w-[120px] truncate 2xl:max-w-[170px]',
                (missing || !dataset) && !empty && 'text-fg-2'
              )}
            >
              {current}
            </span>
          )}
          <ChevronDown
            size={13}
            aria-hidden="true"
            className={cn(
              'text-fg-3 motion-safe:transition-transform',
              open && 'rotate-180'
            )}
          />
        </button>
      </span>
      {position
        ? createPortal(
            <div
              ref={popup}
              id={popupId}
              role="dialog"
              aria-label="Choisir les données"
              onKeyDown={handlePopupKeyDown}
              // Fixed under the token: computed viewport coordinates.
              style={{ top: position.top, left: position.left }}
              className="fixed z-30 flex w-[340px] max-w-[calc(100vw-24px)] flex-col gap-2.5 rounded-xl border border-line-strong bg-raised p-2.5 text-[13px] shadow-pop"
            >
              <label className="flex h-9 items-center gap-2 rounded-lg border border-line-strong bg-sunken px-2.5 focus-within:border-brand-line">
                <Search size={14} aria-hidden="true" className="text-fg-3" />
                <input
                  ref={input}
                  type="search"
                  role="combobox"
                  aria-label="Rechercher un symbole"
                  aria-expanded="true"
                  aria-controls={listId}
                  aria-autocomplete="list"
                  aria-activedescendant={
                    activeId && !showSkeleton ? activeId : undefined
                  }
                  maxLength={MAX_SYMBOL_QUERY_LENGTH}
                  placeholder="BTC, Apple, ETH/USDT…"
                  value={query}
                  onChange={(event) => {
                    setQuery(event.target.value);
                    setActive(0);
                  }}
                  onKeyDown={handleKeyDown}
                  className="min-w-0 flex-1 border-0 bg-transparent p-0 text-fg outline-none placeholder:text-fg-3"
                />
              </label>
              {classes.length > 1 ? (
                <SegmentedControl
                  label="Classe d’actif"
                  value={filter}
                  onValueChange={(value) => {
                    if (isClassFilter(value)) {
                      setFilter(value);
                      setActive(0);
                    }
                  }}
                  options={[
                    { value: 'all', label: 'Tous' },
                    ...classes.map((item) => ({
                      value: item,
                      label: ASSET_CLASS_LABELS[item],
                    })),
                  ]}
                  className="w-full [&>button]:min-h-7 [&>button]:flex-1 [&>button]:justify-center [&>button]:px-1 [&>button]:text-xs"
                />
              ) : null}
              <p role="status" className="sr-only">
                {showSkeleton || pending
                  ? 'Recherche…'
                  : resultsLabel(options.length)}
              </p>
              <div
                id={listId}
                role="listbox"
                aria-label="Jeux de données"
                aria-busy={showSkeleton || pending || undefined}
                className="max-h-[280px] overflow-y-auto overscroll-contain"
              >
                {showSkeleton ? (
                  <div aria-hidden="true" className="grid gap-1.5 p-1">
                    {[0, 1, 2].map((row) => (
                      <Skeleton key={row} className="h-7 w-full" />
                    ))}
                  </div>
                ) : search.isError && searching ? (
                  <p className="m-0 px-2.5 py-3 text-xs text-loss">
                    Recherche indisponible. Réessaie dans un instant.
                  </p>
                ) : options.length === 0 ? (
                  <p className="m-0 px-2.5 py-3 text-xs text-fg-2">
                    {searching
                      ? `Aucun résultat pour « ${typed} ».`
                      : 'Aucune donnée dans cette catégorie.'}
                  </p>
                ) : (
                  sections.map((section, index) => {
                    const headingId = `${listId}-group-${index}`;
                    return (
                      <div
                        key={section.label}
                        role="group"
                        aria-labelledby={headingId}
                        className="py-0.5"
                      >
                        <div
                          id={headingId}
                          role="presentation"
                          className="px-2.5 pb-1 pt-1.5 font-mono text-[10.5px] font-semibold uppercase tracking-[0.07em] text-fg-3"
                        >
                          {section.label}
                        </div>
                        {section.items.map((item) => {
                          const selected = item.id === dataset?.id;
                          const highlighted = item.id === activeOption?.id;
                          return (
                            <div
                              key={item.id}
                              id={optionId(item)}
                              role="option"
                              aria-selected={selected}
                              onPointerDown={(event) => event.preventDefault()}
                              onPointerMove={() =>
                                setActive(options.indexOf(item))
                              }
                              onClick={() => choose(item)}
                              className={cn(
                                'flex min-h-8 cursor-pointer items-center gap-2 rounded-md px-2.5 py-1 text-fg',
                                highlighted && 'bg-brand-soft'
                              )}
                            >
                              <span className="min-w-0 flex-1 truncate">
                                {formatDatasetLabel(item)}
                              </span>
                              <span className="shrink-0 font-mono text-[10.5px] text-fg-3">
                                {ASSET_CLASS_LABELS[assetClassOf(item)]}
                              </span>
                              <Check
                                size={14}
                                aria-hidden="true"
                                className={cn(
                                  'shrink-0 text-brand',
                                  !selected && 'invisible'
                                )}
                              />
                            </div>
                          );
                        })}
                      </div>
                    );
                  })
                )}
              </div>
            </div>,
            document.body
          )
        : null}
    </span>
  );
}
