'use client';

import { CalendarRange, Play, SlidersHorizontal, Square } from 'lucide-react';
import {
  type ChangeEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';

import {
  RiskAcknowledgmentDialog,
  useRiskGate,
} from '@/features/acknowledge-risk';
import {
  isPeriodPreset,
  PERIOD_LABELS,
  PERIOD_PRESETS,
} from '@/features/compose-backtest';
import { cn } from '@/shared/lib/class-names';
import { Button, IconButton, Kbd, Tooltip } from '@/shared/ui';

import { useComposerNotice } from '../model/composer-notice';
import { useDatasetUrl } from '../model/use-dataset-url';
import { useRunComposer } from '../model/use-run-composer';
import { AdvancedSettingsDrawer } from './advanced-settings-drawer';
import {
  ComposerSelectToken,
  TOKEN_CLASS,
  TOKEN_META_CLASS,
} from './composer-token';
import { DatasetPicker } from './dataset-picker';
import { OptimizeDialog } from './optimize-dialog';
import { RUN_COMPOSER_HINT_ID } from './run-composer-hint';

const CAPITAL_FORMAT = new Intl.NumberFormat('fr-FR', {
  maximumFractionDigits: 2,
});
const RUN_IN_PROGRESS =
  'Un backtest est déjà en cours. Attends sa fin ou clique sur « Arrêter ».';

/** "10 000", "10000,5" or "10000.5" → number; blank or invalid → null. */
function parseCapital(text: string): number | null {
  const raw = text.replace(/[\s\u00a0\u202f]/gu, '').replace(',', '.');
  if (raw === '') return null;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : null;
}

const subscribePlatform = () => () => {};
const getPlatformShortcut = () =>
  /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘↵' : 'Ctrl↵';
const getServerShortcut = () => 'Ctrl↵';

function Separator() {
  return <span aria-hidden="true" className="h-[22px] w-px bg-line-strong" />;
}

/**
 * Header "composer" pill: strategy, dataset and capital, then the run
 * button (⌘/Ctrl + Enter), which becomes "Arrêter" while a run is active.
 */
export function RunComposer() {
  const model = useRunComposer();
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [optimizing, setOptimizing] = useState(false);
  const { update: updateSelection } = model;
  // A dataset restored from a link is not a pick: it stays out of "Récents".
  const selectFromUrl = useCallback(
    (datasetId: string) => updateSelection({ datasetId }),
    [updateSelection]
  );
  /** Raw text while the capital field has focus; formatted otherwise. */
  const [capitalDraft, setCapitalDraft] = useState<string | null>(null);
  const {
    selection,
    strategies,
    datasets,
    strategy,
    dataset,
    fieldErrors,
    blockReason,
    advancedChanges,
    canRun,
    isRunning,
    isCancelling,
    update,
    submit,
    stop,
  } = model;
  useDatasetUrl({
    datasets,
    dataset,
    loading: model.datasetsLoading,
    select: selectFromUrl,
  });
  const announce = useComposerNotice((state) => state.announce);
  const riskGate = useRiskGate();
  const { guard } = riskGate;
  const shortcut = useSyncExternalStore(
    subscribePlatform,
    getPlatformShortcut,
    getServerShortcut
  );

  // Latest shortcut behaviour, read by the window listener below.
  const shortcutRef = useRef(() => {});
  useEffect(() => {
    shortcutRef.current = () => {
      if (isRunning) {
        announce(RUN_IN_PROGRESS);
      } else if (!canRun) {
        announce(blockReason?.message ?? 'Lancement indisponible.');
      } else {
        guard(submit);
      }
    };
  }, [announce, blockReason, canRun, guard, isRunning, submit]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        (event.ctrlKey || event.metaKey) &&
        event.key === 'Enter' &&
        !event.repeat &&
        !event.isComposing &&
        !event.defaultPrevented &&
        !(
          event.target instanceof Element &&
          event.target.closest('[data-lab-tour-card]')
        ) &&
        !document.querySelector('dialog[open]')
      ) {
        event.preventDefault();
        shortcutRef.current();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleCapital = (event: ChangeEvent<HTMLInputElement>) => {
    setCapitalDraft(event.target.value);
    update({ capital: parseCapital(event.target.value) });
  };

  const capitalError = fieldErrors.capital;
  const launchDisabled = isCancelling || (!isRunning && !canRun);
  const launchTooltip = isCancelling
    ? 'Annulation en cours…'
    : isRunning
      ? 'Arrêter le backtest en cours'
      : canRun
        ? `Lancer le backtest (${shortcut})`
        : (blockReason?.message ?? 'Lancement indisponible.');
  const tourBlockReason =
    isRunning && !isCancelling
      ? RUN_IN_PROGRESS
      : launchDisabled
        ? launchTooltip
        : undefined;

  return (
    <div
      role="group"
      aria-label="Lancement du backtest"
      data-lab-tour-target="composer"
      className="flex w-full min-w-0 flex-wrap items-center gap-1 rounded-[14px] border border-line bg-sunken p-[5px] shadow-card sm:flex-nowrap"
    >
      <div className="flex min-w-0 items-center gap-1 overflow-x-auto p-0.5 [scrollbar-width:none] [&>*]:shrink-0 max-sm:w-full sm:grow sm:justify-between xl:max-2xl:[&_select]:max-w-[100px]">
        <ComposerSelectToken
          label="Stratégie"
          chip="Py"
          chipClassName="bg-[linear-gradient(135deg,#8B5CF6,#6366F1)]"
          options={strategies.map((item) => ({
            value: item.id,
            label: item.name,
          }))}
          value={strategy?.id ?? null}
          onChange={(strategyId) => update({ strategyId })}
          emptyLabel="Aucune stratégie"
          missing={model.strategyMissing}
          meta={strategy ? `v${strategy.revision}` : undefined}
          disabled={isRunning}
        />
        <Separator />
        <DatasetPicker
          datasets={datasets}
          recent={model.recentDatasets}
          dataset={dataset}
          loading={model.datasetsLoading}
          missing={model.datasetMissing}
          disabled={isRunning}
          onSelect={model.chooseDataset}
        />
        <Separator />
        <ComposerSelectToken
          label="Période"
          chip={<CalendarRange size={12} strokeWidth={2.25} />}
          chipClassName="bg-[linear-gradient(135deg,#0EA5E9,#2563EB)]"
          options={PERIOD_PRESETS.map((preset) => ({
            value: preset,
            label: PERIOD_LABELS[preset],
          }))}
          value={selection.periodPreset}
          onChange={(value) => {
            if (isPeriodPreset(value)) update({ periodPreset: value });
          }}
          emptyLabel="Tout"
          disabled={isRunning}
        />
        {selection.periodPreset === 'custom' ? (
          <span
            className={cn(
              TOKEN_CLASS,
              'gap-1 px-2',
              model.periodError && 'outline outline-1 outline-loss'
            )}
          >
            <input
              type="date"
              aria-label="Début de la période"
              aria-invalid={model.periodError ? true : undefined}
              aria-describedby={
                model.periodError ? RUN_COMPOSER_HINT_ID : undefined
              }
              value={selection.periodStart ?? ''}
              onChange={(event) =>
                update({ periodStart: event.target.value || null })
              }
              disabled={isRunning}
              className="w-[118px] border-0 bg-transparent p-0 font-mono text-[12px] text-inherit outline-none [color-scheme:inherit]"
            />
            <span aria-hidden="true" className={TOKEN_META_CLASS}>
              →
            </span>
            <input
              type="date"
              aria-label="Fin de la période (incluse)"
              aria-invalid={model.periodError ? true : undefined}
              aria-describedby={
                model.periodError ? RUN_COMPOSER_HINT_ID : undefined
              }
              value={selection.periodEnd ?? ''}
              onChange={(event) =>
                update({ periodEnd: event.target.value || null })
              }
              disabled={isRunning}
              className="w-[118px] border-0 bg-transparent p-0 font-mono text-[12px] text-inherit outline-none [color-scheme:inherit]"
            />
          </span>
        ) : null}
        <Separator />
        <label
          className={cn(
            TOKEN_CLASS,
            'pl-2.5',
            capitalError && 'outline outline-1 outline-loss'
          )}
        >
          <input
            type="text"
            inputMode="decimal"
            autoComplete="off"
            aria-label="Capital initial en USD"
            aria-invalid={capitalError ? true : undefined}
            aria-describedby={capitalError ? RUN_COMPOSER_HINT_ID : undefined}
            value={
              capitalDraft ??
              (selection.capital === null
                ? ''
                : CAPITAL_FORMAT.format(selection.capital))
            }
            onFocus={() =>
              setCapitalDraft(
                selection.capital === null
                  ? ''
                  : String(selection.capital).replace('.', ',')
              )
            }
            onBlur={() => setCapitalDraft(null)}
            onChange={handleCapital}
            disabled={isRunning}
            className="w-[80px] appearance-none border-0 bg-transparent p-0 text-right font-mono font-medium tabular-nums text-inherit outline-none"
          />
          <span aria-hidden="true" className={TOKEN_META_CLASS}>
            USD
          </span>
        </label>
      </div>
      <Tooltip
        content="Paramètres, frais, glissement et chauffe"
        className="max-sm:ml-auto"
      >
        {(triggerProps) => (
          <IconButton
            {...triggerProps}
            icon={<SlidersHorizontal size={16} />}
            label="Réglages avancés"
            count={advancedChanges}
            aria-haspopup="dialog"
            onClick={() => setAdvancedOpen(true)}
          />
        )}
      </Tooltip>
      <Tooltip content={launchTooltip} align="end">
        {(triggerProps) => (
          <Button
            {...triggerProps}
            variant={isRunning ? 'danger' : 'primary'}
            data-lab-tour-target="launch"
            data-lab-tour-block-reason={tourBlockReason}
            aria-disabled={launchDisabled || undefined}
            aria-describedby={
              [
                triggerProps['aria-describedby'],
                !isRunning && !canRun ? RUN_COMPOSER_HINT_ID : undefined,
              ]
                .filter(Boolean)
                .join(' ') || undefined
            }
            aria-keyshortcuts={
              isRunning ? undefined : 'Control+Enter Meta+Enter'
            }
            leadingIcon={
              isRunning ? (
                <Square size={13} fill="currentColor" />
              ) : (
                <Play size={14} fill="currentColor" />
              )
            }
            trailing={
              isRunning ? undefined : (
                <Kbd className="ml-0.5 hidden sm:inline-flex">{shortcut}</Kbd>
              )
            }
            onClick={() => {
              if (isCancelling) return;
              if (isRunning) stop();
              else if (canRun) guard(submit);
            }}
            className="h-9 px-2.5 sm:min-w-[112px] sm:px-4"
          >
            {isCancelling ? 'Arrêt…' : isRunning ? 'Arrêter' : 'Lancer'}
          </Button>
        )}
      </Tooltip>
      <AdvancedSettingsDrawer
        open={advancedOpen}
        onClose={() => setAdvancedOpen(false)}
        model={model}
        onOptimize={() => {
          setAdvancedOpen(false);
          guard(() => setOptimizing(true));
        }}
      />
      {optimizing ? (
        <OptimizeDialog model={model} onClose={() => setOptimizing(false)} />
      ) : null}
      {riskGate.isPrompting ? (
        <RiskAcknowledgmentDialog
          onAccept={riskGate.accept}
          onClose={riskGate.dismiss}
        />
      ) : null}
    </div>
  );
}
