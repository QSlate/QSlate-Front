import type { ReactNode } from 'react';

import { RiskDisclaimerNotice } from '@/entities/legal';
import { Toast } from '@/features/lab-state';
import { BacktestProvider } from '@/features/run-backtest';
import { ExecutionLogsConsole } from '@/widgets/execution-logs';
import { LabRail } from '@/widgets/lab-frame';

interface LabLayoutProps {
  readonly children: ReactNode;
}

/**
 * Single frame for every /lab route: the backtest state, icon rail and
 * global overlays mount once and survive client-side navigation. The AMF
 * risk warning stays anchored under every page. Access is
 * guarded by the middleware (redirect to /login without a valid token).
 */
export default function LabLayout({ children }: LabLayoutProps) {
  return (
    <BacktestProvider>
      <div className="isolate grid min-h-dvh grid-cols-[72px_minmax(0,1fr)] bg-canvas bg-[radial-gradient(900px_420px_at_30%_-10%,var(--amb1),transparent_70%),radial-gradient(700px_380px_at_95%_0%,var(--amb2),transparent_70%)] bg-fixed font-sans text-fg">
        <LabRail />
        <div className="flex min-w-0 flex-col">
          <main className="flex min-w-0 flex-1 flex-col">{children}</main>
          <footer className="border-t border-line px-[22px] py-2.5">
            <RiskDisclaimerNotice />
          </footer>
        </div>
        <ExecutionLogsConsole />
        <Toast />
      </div>
    </BacktestProvider>
  );
}
