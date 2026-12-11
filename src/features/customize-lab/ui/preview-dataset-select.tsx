'use client';

import { Check, ChevronDown } from 'lucide-react';
import {
  type CSSProperties,
  type KeyboardEvent,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';

import { formatDatasetLabel, type RunDataset } from '@/entities/dataset';
import { nextRovingIndex } from '@/shared/lib/a11y';
import { cn, FOCUS_RING } from '@/shared/lib/class-names';
import { consumeEscape } from '@/shared/lib/dom';

import styles from './widget-controls.module.css';

interface PreviewDatasetSelectProps {
  readonly datasets: readonly RunDataset[];
  readonly dataset: RunDataset;
  readonly disabled: boolean;
  readonly onChange: (id: string) => void;
}

export function PreviewDatasetSelect({
  datasets,
  dataset,
  disabled,
  onChange,
}: PreviewDatasetSelectProps) {
  const listId = useId();
  const [cursor, setCursor] = useState<number | null>(null);
  const list = useRef<HTMLUListElement>(null);
  const field = useRef<HTMLDivElement>(null);
  const selected = datasets.findIndex((item) => item.id === dataset.id);
  const active = Math.min(cursor ?? selected, datasets.length - 1);
  const open = cursor !== null && !disabled && active >= 0;

  useLayoutEffect(() => {
    const control = field.current;
    const options = list.current;
    const body = control?.closest('.qs-formula-dialog > div');
    if (!open || !control || !options || !body) return;

    const placeMenu = () => {
      const anchor = control.getBoundingClientRect();
      const bounds = body.getBoundingClientRect();
      const below = bounds.bottom - anchor.bottom;
      control.toggleAttribute(
        'data-above',
        below < options.offsetHeight + 4 && anchor.top - bounds.top > below
      );
    };

    placeMenu();
    body.addEventListener('scroll', placeMenu);
    const observer =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(placeMenu)
        : null;
    observer?.observe(body);
    observer?.observe(options);
    return () => {
      body.removeEventListener('scroll', placeMenu);
      observer?.disconnect();
    };
  }, [open]);

  function revealOption(index: number) {
    setCursor(index);
    const viewport = list.current;
    const option = viewport?.children[index];
    if (!viewport || !(option instanceof HTMLElement)) return;
    const top = option.offsetTop;
    const bottom = top + option.offsetHeight;
    if (top < viewport.scrollTop) viewport.scrollTop = top;
    else if (bottom > viewport.scrollTop + viewport.clientHeight) {
      viewport.scrollTop = bottom - viewport.clientHeight;
    }
  }

  function choose(index: number) {
    const next = datasets[index];
    if (next) onChange(next.id);
    setCursor(null);
  }
  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (open && event.key === 'Escape') {
      consumeEscape(event.nativeEvent);
      setCursor(null);
    } else if (open && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault();
      choose(active);
    } else {
      const next = nextRovingIndex(event.key, active, datasets.length);
      if (next !== null) {
        event.preventDefault();
        revealOption(next);
      } else if (
        event.key.length === 1 &&
        /\S/.test(event.key) &&
        !event.ctrlKey &&
        !event.metaKey
      ) {
        const match = datasets.findIndex((item) =>
          formatDatasetLabel(item)
            .toLowerCase()
            .startsWith(event.key.toLowerCase())
        );
        if (match >= 0) revealOption(match);
      }
    }
  }
  return (
    <div ref={field} className={styles.datasetField} data-open={open}>
      <button
        type="button"
        role="combobox"
        aria-label="Jeu de données de l’aperçu"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open ? listId + '-' + active : undefined}
        onKeyDown={onKeyDown}
        onClick={() => {
          if (open) setCursor(null);
          else revealOption(Math.max(0, selected));
        }}
        onBlur={() => setCursor(null)}
        disabled={disabled}
        className={cn(
          FOCUS_RING,
          'flex h-9 w-full cursor-pointer items-center justify-between gap-3 rounded-lg px-3 text-left text-[13px] font-medium text-fg disabled:cursor-not-allowed disabled:opacity-50'
        )}
      >
        <span className="truncate">{formatDatasetLabel(dataset)}</span>
        <ChevronDown
          size={14}
          className={cn(
            'shrink-0 text-fg-2 motion-safe:transition-transform',
            open && 'rotate-180'
          )}
          aria-hidden="true"
        />
      </button>
      <div className={styles.reveal} inert={!open} aria-hidden={!open}>
        <div className={styles.clip}>
          <ul
            ref={list}
            id={listId}
            role="listbox"
            aria-label="Jeux de données"
            className={styles.options}
            style={{ '--cursor': active } as CSSProperties}
          >
            {datasets.map((item, index) => (
              <li
                key={item.id}
                id={listId + '-' + index}
                role="option"
                aria-selected={item.id === dataset.id}
                data-active={active === index}
                style={{ '--order': Math.min(index, 5) } as CSSProperties}
                onPointerMove={(event) => {
                  if (event.pointerType !== 'touch') setCursor(index);
                }}
                onPointerDown={(event) => event.preventDefault()}
                onClick={() => choose(index)}
                className={styles.option}
              >
                <span className="truncate">{formatDatasetLabel(item)}</span>
                {item.id === dataset.id && (
                  <Check
                    size={14}
                    className="shrink-0 text-brand"
                    aria-hidden="true"
                  />
                )}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
