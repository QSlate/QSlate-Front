'use client';

import { CircleHelp } from 'lucide-react';
import { useCallback, useLayoutEffect, useRef, useState } from 'react';

import {
  type LabTourSection,
  useAuthStore,
  useUserStore,
} from '@/entities/user';
import { restoreFocus } from '@/shared/lib/dom';
import { useHydratedStore } from '@/shared/lib/store';
import { Button, IconButton } from '@/shared/ui';

import { useTourProgress } from '../model/progress';
import { LAB_TOURS } from '../model/steps';
import { OnboardingTour } from './onboarding-tour';

interface LabOnboardingProps {
  readonly section?: LabTourSection | undefined;
  readonly ready?: boolean | undefined;
}

export function LabOnboarding({
  section = 'lab',
  ready = true,
}: LabOnboardingProps) {
  const userId = useHydratedStore(useAuthStore, (state) =>
    state.isAuthenticated ? state.user?.id : undefined
  );
  return userId ? (
    <AccountOnboarding
      key={`${userId}:${section}`}
      userId={userId}
      section={section}
      ready={ready}
    />
  ) : null;
}

interface AccountOnboardingProps {
  readonly userId: number;
  readonly section: LabTourSection;
  readonly ready: boolean;
}

function AccountOnboarding({ userId, ready, section }: AccountOnboardingProps) {
  const { replayLabel, steps } = LAB_TOURS[section];
  const completed = useUserStore(
    (state) => state.hasCompletedOnboarding[userId]?.[section] === true
  );
  const complete = useUserStore((state) => state.completeOnboarding);
  const savedStep = useTourProgress((state) =>
    state.userId === userId ? state.steps[section] : undefined
  );
  const setStep = useTourProgress((state) => state.setStep);
  const step = savedStep ?? (completed ? null : 0);
  const [replay, setReplay] = useState(0);
  const [helpOpen, setHelpOpen] = useState(false);
  const help = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef<Element | null>(null);
  const restoreOnClose = useRef(false);

  useLayoutEffect(() => {
    if (step !== null || !restoreOnClose.current) return;
    restoreOnClose.current = false;
    restoreFocus(returnFocus.current, { preventScroll: true });
    returnFocus.current = null;
  }, [step]);

  const close = useCallback(() => {
    restoreOnClose.current = true;
    setHelpOpen(false);
    complete(userId, section);
    setStep(userId, section, undefined);
  }, [complete, section, setStep, userId]);

  const rememberFocus = useCallback((previous: Element | null) => {
    returnFocus.current ??= previous === document.body ? null : previous;
  }, []);

  return (
    <>
      <div
        className="relative flex"
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget))
            setHelpOpen(false);
        }}
        onKeyDown={(event) => {
          if (event.key !== 'Escape' || !helpOpen) return;
          event.preventDefault();
          event.stopPropagation();
          setHelpOpen(false);
          help.current?.focus();
        }}
      >
        <IconButton
          ref={help}
          label="Aide"
          icon={<CircleHelp size={16} />}
          aria-expanded={helpOpen}
          onClick={() => setHelpOpen((open) => !open)}
        />
        {helpOpen ? (
          <div className="absolute right-0 top-full z-40 mt-2 rounded-xl border border-line-strong bg-raised p-1.5 shadow-pop">
            <Button
              variant="quiet"
              onClick={() => {
                setHelpOpen(false);
                returnFocus.current = help.current;
                setStep(userId, section, 0);
                setReplay((count) => count + 1);
              }}
            >
              {replayLabel}
            </Button>
          </div>
        ) : null}
      </div>
      <OnboardingTour
        key={replay}
        step={ready ? step : null}
        steps={steps}
        onOpen={rememberFocus}
        onPrevious={() => {
          if (step !== null && step > 0) {
            setStep(userId, section, step - 1);
          }
        }}
        onNext={() => {
          if (step === steps.length - 1) close();
          else if (step !== null) {
            setStep(userId, section, step + 1);
          }
        }}
        onClose={close}
      />
    </>
  );
}
