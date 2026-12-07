'use client';

import { ChevronDown, ShieldAlert } from 'lucide-react';
import { useId, useState } from 'react';

import { cn, FOCUS_RING } from '@/shared/lib/class-names';

import { RISK_DISCLAIMER } from '../model/risk-disclaimer';
import {
  DisclaimerLanguageToggle,
  useDisclaimerLanguage,
} from './disclaimer-language-toggle';

interface RiskDisclaimerNoticeProps {
  readonly className?: string | undefined;
}

/**
 * Non-dismissible AMF risk warning: the mandatory sentence is always
 * visible, the full notice unfolds on demand, and the reader can switch
 * between French and English.
 */
export function RiskDisclaimerNotice({ className }: RiskDisclaimerNoticeProps) {
  const language = useDisclaimerLanguage();
  const copy = RISK_DISCLAIMER[language];
  const [expanded, setExpanded] = useState(false);
  const detailsId = useId();

  return (
    <aside
      aria-label={copy.title}
      lang={language}
      className={cn('text-[11.5px] leading-relaxed text-fg-2', className)}
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <ShieldAlert
          aria-hidden="true"
          size={14}
          className="shrink-0 text-warn"
        />
        <p className="m-0 min-w-0 flex-1 basis-[320px]">
          <strong className="font-semibold text-fg">
            {copy.title}
            {language === 'fr' ? '\u00a0: ' : ': '}
          </strong>
          {copy.summary}
        </p>
        <div className="flex max-w-full flex-wrap items-center gap-2">
          <button
            type="button"
            aria-expanded={expanded}
            aria-controls={detailsId}
            onClick={() => setExpanded((open) => !open)}
            className={cn(
              FOCUS_RING,
              'inline-flex cursor-pointer items-center gap-1 rounded-md border-0 bg-transparent px-1.5 py-0.5 text-[11.5px] font-medium text-fg-2 hover:text-fg'
            )}
          >
            {copy.readMore}
            <ChevronDown
              aria-hidden="true"
              size={13}
              className={cn(
                'transition-transform motion-reduce:transition-none',
                expanded && 'rotate-180'
              )}
            />
          </button>
          <DisclaimerLanguageToggle />
        </div>
      </div>
      <div id={detailsId} hidden={!expanded} className="mt-2 pl-[26px]">
        {copy.details.map((paragraph) => (
          <p key={paragraph} className="m-0 mt-1.5 max-w-[880px] first:mt-0">
            {paragraph}
          </p>
        ))}
      </div>
    </aside>
  );
}
