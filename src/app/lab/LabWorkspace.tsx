'use client';

import { Terminal } from 'lucide-react';

import { useHasBacktests } from '@/entities/backtest';
import { useDashboards, useDashboardStore } from '@/features/customize-lab';
import { ExportActions } from '@/features/export-backtest';
import { LabOnboarding } from '@/features/lab-onboarding';
import { useLabStore } from '@/features/lab-state';
import { useBacktest } from '@/features/run-backtest';
import { IconButton, Tooltip } from '@/shared/ui';
import {
  CapitalChartWidget,
  DrawdownChartWidget,
  FormulaEditorWidget,
  MaxDrawdownWidget,
  MonthlyReturnsWidget,
  NetReturnWidget,
  PriceChartWidget,
  ReplayWidget,
  SharpeWidget,
  TradeDistributionWidget,
  TradesTableWidget,
  WinRateWidget,
} from '@/widgets/backtest-results';
import {
  CreateWidgetButton,
  CustomizeDashboardButton,
  DashboardTabs,
  LabDashboard,
  type WidgetComponents,
} from '@/widgets/lab-dashboard';
import { LabHeader, RunStatusStrip } from '@/widgets/lab-frame';
import { LabWelcome } from '@/widgets/lab-welcome';
import { RunComposer, RunComposerHint } from '@/widgets/run-composer';

const WIDGET_COMPONENTS: WidgetComponents = {
  'net-return': NetReturnWidget,
  'max-drawdown': MaxDrawdownWidget,
  sharpe: SharpeWidget,
  'win-rate': WinRateWidget,
  'capital-chart': CapitalChartWidget,
  'price-chart': PriceChartWidget,
  replay: ReplayWidget,
  drawdowns: DrawdownChartWidget,
  'monthly-returns': MonthlyReturnsWidget,
  'trade-distribution': TradeDistributionWidget,
  'formula-editor': FormulaEditorWidget,
  trades: TradesTableWidget,
};

/** Lab page: run composer, live status, dashboard tabs and widgets. */
export function LabWorkspace() {
  const showToast = useLabStore((state) => state.showToast);
  const isLogsOpen = useLabStore((state) => state.isExecutionLogsOpen);
  const toggleLogs = useLabStore((state) => state.toggleExecutionLogs);
  const dashboards = useDashboards();
  const editing = useDashboardStore((state) => state.draft !== null);
  const hasBacktests = useHasBacktests();
  const { status, result } = useBacktest();
  const firstRun =
    dashboards.data?.length === 0 &&
    hasBacktests.data === false &&
    status === 'idle' &&
    result === null;

  return (
    <>
      <LabHeader
        title="Lab"
        actions={
          <>
            {result && <ExportActions runId={result.id} notify={showToast} />}
            <Tooltip content="Journal d'exécution">
              {(triggerProps) => (
                <IconButton
                  {...triggerProps}
                  icon={<Terminal size={16} />}
                  label="Logs d'exécution"
                  aria-pressed={isLogsOpen}
                  onClick={toggleLogs}
                />
              )}
            </Tooltip>
            <CreateWidgetButton />
            <CustomizeDashboardButton />
            <LabOnboarding
              ready={!dashboards.isPending && !hasBacktests.isPending}
            />
          </>
        }
      >
        <RunComposer />
      </LabHeader>
      <RunComposerHint />
      {firstRun && !editing ? (
        <LabWelcome />
      ) : (
        <>
          <RunStatusStrip>
            <DashboardTabs components={WIDGET_COMPONENTS} />
          </RunStatusStrip>
          <LabDashboard components={WIDGET_COMPONENTS} />
        </>
      )}
    </>
  );
}
