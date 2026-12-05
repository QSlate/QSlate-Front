'use client';

import { ShieldAlert } from 'lucide-react';
import { useId, useState } from 'react';

import {
  DisclaimerLanguageToggle,
  RISK_DISCLAIMER,
  useDisclaimerLanguage,
} from '@/entities/legal';
import { cn, FOCUS_RING } from '@/shared/lib/class-names';
import { Button, Dialog } from '@/shared/ui';

interface RiskAcknowledgmentDialogProps {
  readonly onAccept: () => void;
  readonly onClose: () => void;
}

/**
 * One-time AMF risk acknowledgment, required before the first simulation:
 * the confirm button stays disabled until the checkbox is ticked.
 */
export function RiskAcknowledgmentDialog({
  onAccept,
  onClose,
}: RiskAcknowledgmentDialogProps) {
  const language = useDisclaimerLanguage();
  const copy = RISK_DISCLAIMER[language];
  const [checked, setChecked] = useState(false);
  const checkboxId = useId();

  return (
    <Dialog
      title={copy.title}
      description={copy.summary}
      onClose={onClose}
      closeLabel={copy.cancel}
      footer={
        <>
          <Button variant="quiet" onClick={onClose}>
            {copy.cancel}
          </Button>
          <Button
            variant="primary"
            disabled={!checked}
            leadingIcon={<ShieldAlert size={14} />}
            onClick={onAccept}
          >
            {copy.confirm}
          </Button>
        </>
      }
    >
      <div lang={language} className="mt-4 flex flex-col gap-3">
        <DisclaimerLanguageToggle className="self-start" />
        <div className="flex flex-col gap-2 rounded-xl border border-line bg-sunken p-3.5 text-[12.5px] leading-relaxed text-fg-2">
          {copy.details.map((paragraph) => (
            <p key={paragraph} className="m-0">
              {paragraph}
            </p>
          ))}
        </div>
        <label
          htmlFor={checkboxId}
          className="flex cursor-pointer items-start gap-2.5 text-[12.5px] leading-relaxed text-fg"
        >
          <input
            id={checkboxId}
            type="checkbox"
            checked={checked}
            onChange={(event) => setChecked(event.target.checked)}
            className={cn(
              FOCUS_RING,
              'mt-[3px] size-4 shrink-0 cursor-pointer accent-brand'
            )}
          />
          <span>{copy.acknowledgment}</span>
        </label>
      </div>
    </Dialog>
  );
}
