'use client';

import { Check, ChevronDown } from 'lucide-react';
import { type KeyboardEvent, useEffect, useId, useRef, useState } from 'react';

import { formatDatasetLabel, type RunDataset } from '@/entities/dataset';
import { nextRovingIndex } from '@/shared/lib/a11y';
import { cn, FOCUS_RING } from '@/shared/lib/class-names';
import { consumeEscape } from '@/shared/lib/dom';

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
  const activeOption = useRef<HTMLLIElement>(null);
  const selected = datasets.findIndex((item) => item.id === dataset.id);
  const open = cursor !== null && !disabled;
  useEffect(() => {
    if (open) activeOption.current?.scrollIntoView?.({ block: 'nearest' });
  }, [open, cursor]);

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
      choose(cursor);
    } else {
      const next = nextRovingIndex(
        event.key,
        cursor ?? selected,
        datasets.length
      );
      if (next !== null) {
        event.preventDefault();
        setCursor(next);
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
        if (match >= 0) setCursor(match);
      }
    }
  }
  return (
    <div className="relative min-w-0">
      <button
        type="button"
        role="combobox"
        aria-label="Jeu de données de l’aperçu"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open ? listId + '-' + cursor : undefined}
        onKeyDown={onKeyDown}
        onClick={() => setCursor(open ? null : Math.max(0, selected))}
        onBlur={() => setCursor(null)}
        disabled={disabled}
        className={cn(
          FOCUS_RING,
          'flex h-9 w-full items-center justify-between gap-3 rounded-lg border border-line-strong bg-raised px-3 text-left text-[13px] font-medium text-fg hover:border-brand-line'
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
      <ul
        id={listId}
        role="listbox"
        aria-label="Jeux de données"
        hidden={!open}
        className="absolute inset-x-0 top-full z-10 mt-1 max-h-48 overflow-y-auto overscroll-contain rounded-lg border border-line-strong bg-raised p-1 text-[13px] shadow-pop"
      >
        {open &&
          datasets.map((item, index) => (
            <li
              key={item.id}
              id={listId + '-' + index}
              role="option"
              aria-selected={item.id === dataset.id}
              ref={cursor === index ? activeOption : undefined}
              onPointerDown={(e) => e.preventDefault()}
              onClick={() => choose(index)}
              className={cn(
                'flex min-h-8 cursor-pointer items-center justify-between gap-2 rounded-md px-2.5 py-1 text-fg hover:bg-brand-soft',
                cursor === index && 'bg-brand-soft'
              )}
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
  );
}
