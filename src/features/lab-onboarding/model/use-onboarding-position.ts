'use client';

import { type RefObject, useLayoutEffect, useState } from 'react';

import { clipRect, placeCard, type Rect } from './position';
import { LAST_STEP, ONBOARDING_STEPS, type TourTarget } from './steps';

interface Anchor {
  readonly kind: TourTarget;
  readonly element: HTMLElement;
  readonly bounds: Rect;
}

interface Position extends ReturnType<typeof placeCard> {
  readonly step: number;
  readonly anchor: TourTarget | undefined;
  readonly control: HTMLElement | null;
  readonly blockReason: string | undefined;
  readonly moveSpotlight: boolean;
}

const selector = (target: TourTarget | 'launch') =>
  `[data-lab-tour-target="${target}"]`;

function findAnchor(
  step: number,
  viewport: Rect,
  headerBottom: number
): Anchor | null {
  for (const kind of ONBOARDING_STEPS[step]?.targets ?? []) {
    let first: Anchor | null = null;
    const gridViewport =
      kind === 'widget-grip'
        ? document
            .querySelector('[data-lab-tour-grid-scroll]')
            ?.getBoundingClientRect()
        : undefined;
    for (const element of document.querySelectorAll<HTMLElement>(
      selector(kind)
    )) {
      const { left, top, right, bottom } = element.getBoundingClientRect();
      if (right <= left || bottom <= top) continue;
      const bounds = clipRect(
        { left: left - 5, top: top - 5, right: right + 5, bottom: bottom + 5 },
        {
          ...viewport,
          left: Math.max(
            viewport.left + 2,
            gridViewport?.left ?? viewport.left
          ),
          top:
            kind === 'workspace' ||
            kind === 'widget-grip' ||
            kind === 'add-widget'
              ? Math.max(viewport.top, headerBottom)
              : viewport.top + 2,
          right: Math.min(
            viewport.right - 2,
            gridViewport?.right ?? viewport.right
          ),
          bottom: viewport.bottom - 2,
        }
      );
      if (
        bounds &&
        kind === 'widget-grip' &&
        document.activeElement === element
      )
        return { kind, element, bounds };
      if (
        bounds &&
        (!first ||
          bounds.top < first.bounds.top ||
          (bounds.top === first.bounds.top && bounds.left < first.bounds.left))
      ) {
        first = { kind, element, bounds };
      }
    }
    if (first) return first;
  }
  return null;
}

function sameRect(a: Rect | null, b: Rect | null) {
  return (
    a === b ||
    (a !== null &&
      b !== null &&
      a.left === b.left &&
      a.top === b.top &&
      a.right === b.right &&
      a.bottom === b.bottom)
  );
}

/** Measures the real controls in viewport coordinates, independently of the
 * spotlight animation. Scroll and resize updates can go straight to the new bounds. */
export function useOnboardingPosition(
  step: number | null,
  panel: RefObject<HTMLElement | null>
) {
  const [position, setPosition] = useState<Position | null>(null);

  useLayoutEffect(() => {
    const card = panel.current;
    if (step === null || !card) return;

    const main = document.querySelector('main');
    const header = document.querySelector('[data-lab-header]');
    const visual = window.visualViewport;
    let frame = 0;
    let watched: HTMLElement | null = null;

    const measure = () => {
      if (document.querySelector('dialog[open]')) {
        setPosition(null);
        return;
      }

      const left = visual?.offsetLeft ?? 0;
      const top = visual?.offsetTop ?? 0;
      const viewport = {
        left,
        top,
        right:
          left +
          (visual?.width ??
            (document.documentElement.clientWidth || window.innerWidth)),
        bottom: top + (visual?.height ?? window.innerHeight),
      };
      const headerBottom = header?.getBoundingClientRect().bottom ?? top;
      const anchor = findAnchor(step, viewport, headerBottom);
      const element = anchor?.element ?? null;
      if (watched !== element) {
        if (watched) resize?.unobserve(watched);
        if (element) resize?.observe(element);
        watched = element;
      }

      const next = placeCard(
        viewport,
        { width: card.offsetWidth, height: card.offsetHeight },
        anchor?.bounds ?? null,
        anchor?.kind === 'strategies' || anchor?.kind === 'widget-grip'
          ? 'side'
          : anchor?.kind === 'composer' || anchor?.kind === 'customize'
            ? 'end'
            : 'start'
      );
      const kind = anchor?.kind;
      const launch =
        step === LAST_STEP
          ? document.querySelector<HTMLButtonElement>(selector('launch'))
          : null;
      const blockReason = launch?.dataset.labTourBlockReason;
      const control = next.spotlight && kind !== 'workspace' ? element : null;
      setPosition((previous) => {
        const sameSpotlight = sameRect(
          previous?.spotlight ?? null,
          next.spotlight
        );
        if (
          previous?.step === step &&
          previous.anchor === kind &&
          previous.control === control &&
          previous.blockReason === blockReason &&
          previous.left === next.left &&
          previous.top === next.top &&
          sameSpotlight
        )
          return previous;

        return {
          ...next,
          step,
          anchor: kind,
          control,
          blockReason,
          moveSpotlight:
            previous !== null &&
            (sameSpotlight
              ? previous.moveSpotlight
              : previous.step !== step || previous.anchor !== kind),
        };
      });
    };

    const schedule = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        measure();
      });
    };

    const resize =
      typeof ResizeObserver === 'undefined'
        ? null
        : new ResizeObserver(schedule);
    resize?.observe(card);
    if (main) resize?.observe(main);
    if (header) resize?.observe(header);

    const mutations = new MutationObserver(schedule);
    mutations.observe(document.body, {
      subtree: true,
      attributes: true,
      attributeFilter: ['open'],
    });
    mutations.observe(main ?? document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['open', 'style', 'data-lab-tour-block-reason'],
    });
    window.addEventListener('resize', schedule);
    window.addEventListener('scroll', schedule, true);
    visual?.addEventListener('resize', schedule);
    visual?.addEventListener('scroll', schedule);
    measure();

    return () => {
      cancelAnimationFrame(frame);
      resize?.disconnect();
      mutations.disconnect();
      window.removeEventListener('resize', schedule);
      window.removeEventListener('scroll', schedule, true);
      visual?.removeEventListener('resize', schedule);
      visual?.removeEventListener('scroll', schedule);
    };
  }, [step, panel]);

  return step === null ? null : position;
}
