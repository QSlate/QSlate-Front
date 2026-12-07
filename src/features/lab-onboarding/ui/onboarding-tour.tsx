'use client';

import { AnimatePresence, motion } from 'framer-motion';
import { useId, useLayoutEffect, useRef, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';

import { Button } from '@/shared/ui';

import { LAST_STEP, ONBOARDING_STEPS } from '../model/steps';
import { useOnboardingPosition } from '../model/use-onboarding-position';

const MOTION_QUERY = '(prefers-reduced-motion: reduce)';

function subscribeToMotionPreference(update: () => void) {
  const query = window.matchMedia?.(MOTION_QUERY);
  query?.addEventListener('change', update);
  return () => query?.removeEventListener('change', update);
}

const prefersReducedMotion = () =>
  window.matchMedia?.(MOTION_QUERY).matches ?? false;

interface OnboardingTourProps {
  readonly step: number | null;
  readonly editing: boolean;
  readonly onOpen: (previous: Element | null) => void;
  readonly onPrevious: () => void;
  readonly onNext: () => void;
  readonly onClose: () => void;
}

export function OnboardingTour({
  step,
  editing,
  onOpen,
  onPrevious,
  onNext,
  onClose,
}: OnboardingTourProps) {
  const panel = useRef<HTMLElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  const hasFocused = useRef(false);
  const previousControl = useRef<HTMLElement | null>(null);
  const title = useId();
  const description = useId();
  const position = useOnboardingPosition(step, panel);
  const reduced = useSyncExternalStore(
    subscribeToMotionPreference,
    prefersReducedMotion,
    () => true
  );
  const visible = step !== null && position?.step === step;
  const control = visible ? position.control : null;
  const composerTarget = visible && position.anchor === 'composer';

  useLayoutEffect(() => {
    if (!visible) return;
    if (!hasFocused.current) {
      onOpen(document.activeElement);
      next.current?.focus({ preventScroll: true });
      hasFocused.current = true;
    }
  }, [visible, onOpen]);

  useLayoutEffect(() => {
    const previous = previousControl.current;
    if (
      previous?.dataset.labTourTarget === 'customize' &&
      previous !== control &&
      document.activeElement === previous
    ) {
      control?.focus({ preventScroll: true });
    }
    previousControl.current = control;
  }, [control]);

  useLayoutEffect(() => {
    const card = panel.current;
    if (step === null || !card) {
      hasFocused.current = false;
      return;
    }
    if (!visible || reduced || typeof card.animate !== 'function') return;

    // Keep the buttons mounted and interrupt the entrance on every step change.
    const entrance = card.animate(
      [
        { opacity: 0, transform: 'translateY(5px)' },
        { opacity: 1, transform: 'none' },
      ],
      {
        duration: 180,
        delay: step === 0 ? 0 : 150,
        easing: 'ease-out',
        fill: 'backwards',
      }
    );
    return () => entrance.cancel();
  }, [step, visible, reduced]);

  useLayoutEffect(() => {
    if (!visible) return;
    const handleKey = (event: KeyboardEvent) => {
      if (
        document.querySelector('dialog[open]') ||
        (event.target instanceof Element &&
          event.target.closest('[role="dialog"]:not([data-lab-tour-card])'))
      )
        return;
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onClose();
      } else if (event.key === 'Tab' && panel.current) {
        const buttons = [
          ...panel.current.querySelectorAll<HTMLButtonElement>(
            'button:enabled'
          ),
        ];
        const targets = control?.isConnected
          ? composerTarget
            ? Array.from(
                control.querySelectorAll<HTMLElement>(
                  'button:enabled, input:enabled, select:enabled'
                )
              )
            : [control]
          : [];
        const stops = [...buttons, ...targets];
        const index = stops.findIndex(
          (element) => element === document.activeElement
        );
        if (index < 0) return;
        const direction = event.shiftKey ? -1 : 1;
        event.preventDefault();
        const destination =
          stops[(index + direction + stops.length) % stops.length];
        // The sticky composer has its own horizontal scroller on narrow
        // screens. Let focusing a field reveal it inside that scroller.
        destination?.focus({
          preventScroll: !composerTarget || !control?.contains(destination),
        });
      }
    };

    // The tour owns Escape unless a native dialog is open, including while
    // a tooltip is showing on the highlighted control or the grid is in edit mode.
    window.addEventListener('keydown', handleKey, true);
    return () => window.removeEventListener('keydown', handleKey, true);
  }, [visible, control, composerTarget, onClose]);

  const spot = position?.spotlight;
  const pose = spot
    ? {
        x: spot.left,
        y: spot.top,
        width: spot.right - spot.left,
        height: spot.bottom - spot.top,
      }
    : { x: position?.left ?? 0, y: position?.top ?? 0, width: 0, height: 0 };
  const anchor = visible ? position.anchor : undefined;
  const blockReason = visible ? position.blockReason : undefined;

  return createPortal(
    <>
      <AnimatePresence>
        {step !== null && position ? (
          <motion.div
            aria-hidden="true"
            className="pointer-events-none fixed inset-0 z-[60] overflow-hidden"
            initial={reduced ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduced ? 0 : 0.18, ease: 'easeOut' }}
          >
            <motion.div
              key={String(reduced)}
              data-lab-tour-spotlight=""
              initial={false}
              animate={{
                ...pose,
                borderRadius: anchor === 'widget-grip' ? 9 : 15,
                borderColor: spot ? 'var(--brand)' : 'transparent',
              }}
              transition={{
                duration: reduced || !position.moveSpotlight ? 0 : 0.35,
                ease: 'easeOut',
              }}
              className="absolute left-0 top-0 border shadow-[0_0_0_200vmax_color-mix(in_srgb,var(--scrim)_75%,transparent)]"
            />
          </motion.div>
        ) : null}
      </AnimatePresence>
      {step !== null ? (
        <section
          ref={panel}
          role="dialog"
          aria-labelledby={title}
          aria-describedby={description}
          data-lab-tour-card=""
          className="fixed z-[61] w-[min(340px,calc(100vw-24px))] max-w-[calc(100vw-24px)] max-h-[calc(100dvh-24px)] overflow-y-auto rounded-[16px] border border-line-strong bg-raised text-fg shadow-pop max-[599px]:w-[calc(100vw-24px)]"
          style={{
            left: position?.left ?? 0,
            top: position?.top ?? 0,
            visibility: visible ? 'visible' : 'hidden',
          }}
        >
          <div
            aria-live="polite"
            aria-atomic="true"
            className="px-4 pb-3 pt-3.5 sm:px-[18px]"
          >
            <p className="m-0 text-xs font-medium tabular-nums text-fg-2">
              Étape {step + 1} sur {ONBOARDING_STEPS.length}
            </p>
            <h2
              id={title}
              className="m-0 mt-1 text-[17px] font-semibold leading-tight tracking-[-0.01em]"
            >
              {ONBOARDING_STEPS[step]?.title}
            </h2>
            <div
              id={description}
              className="mt-2 space-y-1.5 text-pretty text-[13px] leading-relaxed text-fg-2"
            >
              {step === 0 ? (
                <p className="m-0">
                  Teste tes stratégies sur des données de marché et lis les
                  résultats dans ton dashboard.
                </p>
              ) : null}
              {step === 1 ? (
                <p className="m-0">
                  {anchor === 'add-widget'
                    ? 'Clique sur « Ajouter un widget » pour faire apparaître sa poignée de déplacement.'
                    : editing
                      ? 'Saisis la poignée d’un widget pour le déplacer. Au clavier, utilise les flèches.'
                      : 'Clique sur « Personnaliser », puis saisis la poignée d’un widget pour le déplacer.'}
                </p>
              ) : null}
              {step === 2 ? (
                <p className="m-0">
                  Ouvre « Stratégies » dans le rail pour créer ou importer une
                  stratégie Python.
                </p>
              ) : null}
              {step === LAST_STEP ? (
                <p className="m-0">
                  {blockReason ??
                    'Choisis ta stratégie, tes données, la période et le capital, puis clique sur « Lancer ».'}
                </p>
              ) : null}
              {visible && !spot ? (
                <p className="m-0">
                  Le repère est hors de vue ou indisponible. Tu peux continuer.
                </p>
              ) : null}
            </div>
          </div>
          <footer className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 border-t border-line px-3 py-2.5 sm:px-3.5">
            <Button
              variant="quiet"
              onClick={onClose}
              className="max-sm:min-h-11"
            >
              Passer
            </Button>
            <div className="flex gap-1.5">
              <Button
                variant="secondary"
                disabled={step === 0}
                onClick={() => {
                  if (step === 1) next.current?.focus({ preventScroll: true });
                  onPrevious();
                }}
                className="max-sm:min-h-11"
              >
                Précédent
              </Button>
              <Button
                ref={next}
                variant="quiet"
                onClick={onNext}
                className="border-brand-line! bg-brand-soft! font-semibold! text-brand! hover:border-brand! max-sm:min-h-11"
              >
                {step === LAST_STEP ? 'Terminer' : 'Suivant'}
              </Button>
            </div>
          </footer>
        </section>
      ) : null}
    </>,
    document.body
  );
}
