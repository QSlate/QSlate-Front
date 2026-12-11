import type { Metadata } from 'next';

import { LabOnboarding } from '@/features/lab-onboarding';
import { BacktestRunsView } from '@/widgets/backtest-runs';
import { LabHeader } from '@/widgets/lab-frame';

export const metadata: Metadata = {
  title: 'Historique · QSlate',
  description: 'Historique de tes backtests',
};

export default function RunsPage() {
  return (
    <>
      <LabHeader
        title="Historique"
        actions={<LabOnboarding section="history" />}
      />
      <BacktestRunsView />
    </>
  );
}
