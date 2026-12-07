'use client';

import { CircleHelp } from 'lucide-react';
import { useCallback, useLayoutEffect, useRef, useState } from 'react';

import { useAuthStore, useUserStore } from '@/entities/user';
import { restoreFocus } from '@/shared/lib/dom';
import { useHydratedStore } from '@/shared/lib/store';
import { Button, IconButton } from '@/shared/ui';

import { useTourProgress } from '../model/progress';
import { LAST_STEP } from '../model/steps';
import { OnboardingTour } from './onboarding-tour';

interface LabOnboardingProps {
  readonly ready: boolean;
  readonly editing: boolean;
}

export function LabOnboarding(props: LabOnboardingProps) {
  const userId = useHydratedStore(useAuthStore, (state) =>
    state.isAuthenticated ? state.user?.id : undefined
  );
  return userId ? (
    <AccountOnboarding key={userId} userId={userId} {...props} />
  ) : null;
}

interface AccountOnboardingProps extends LabOnboardingProps {
  readonly userId: number;
}

function AccountOnboarding({ userId, ready, editing }: AccountOnboardingProps) {
  const completed = useUserStore(
    (state) => state.hasCompletedOnboarding[userId] === true
  );
  const complete = useUserStore((state) => state.completeOnboarding);
  const savedStep = useTourProgress(({ active }) =>
    active?.userId === userId ? active.step : null
  );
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
    complete(userId);
    useTourProgress.setState({ active: null });
  }, [complete, userId]);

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
                useTourProgress.setState({ active: { userId, step: 0 } });
                setReplay((count) => count + 1);
              }}
            >
              Revoir le tutoriel du Lab
            </Button>
          </div>
        ) : null}
      </div>
      <OnboardingTour
        key={replay}
        step={ready ? step : null}
        editing={editing}
        onOpen={rememberFocus}
        onPrevious={() => {
          if (step !== null && step > 0) {
            useTourProgress.setState({ active: { userId, step: step - 1 } });
          }
        }}
        onNext={() => {
          if (step === LAST_STEP) close();
          else if (step !== null) {
            useTourProgress.setState({ active: { userId, step: step + 1 } });
          }
        }}
        onClose={close}
      />
    </>
  );
}
