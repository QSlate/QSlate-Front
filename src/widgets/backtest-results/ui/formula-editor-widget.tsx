'use client';

import { Play, RotateCcw, Save } from 'lucide-react';
import dynamic from 'next/dynamic';
import {
  type FormEvent,
  type KeyboardEvent,
  useId,
  useMemo,
  useState,
} from 'react';

import type { BacktestResult } from '@/entities/backtest';
import {
  type Candle,
  formatDatasetLabel,
  type RunDataset,
  useDatasetCandles,
} from '@/entities/dataset';
import {
  computeCurve,
  diagnoseFormula,
  FORMULA_EXAMPLES,
  lineColumnAt,
  useCreateCustomWidget,
} from '@/features/customize-lab';
import { useLabStore } from '@/features/lab-state';
import {
  Button,
  Dialog,
  Input,
  SegmentedControl,
  Skeleton,
  Switch,
  Tooltip,
} from '@/shared/ui';

import { formatPrice, MONTH_LABELS } from '../model/format';
import {
  DEFAULT_FORMULA,
  useFormulaDraftStore,
} from '../model/formula-draft-store';
import { runRange, useRunDataset } from '../model/run-dataset';
import { useReplayMoment } from '../model/use-replay-moment';
import { useResultView } from '../model/use-result-view';
import { ChartDataView } from './chart-data-view';
import {
  ResultEmpty,
  ResultError,
  ResultFrame,
  ResultSkeleton,
  ResultUnavailable,
} from './result-states';
import { type SeriesPoint, TimeSeriesChart } from './time-series-chart';

const FormulaEditor = dynamic(
  () =>
    import('@/shared/ui/code-editor').then(
      (module) => module.MonacoEditorWrapper
    ),
  { ssr: false, loading: () => <Skeleton className="h-full w-full" /> }
);

const PANE_OPTIONS = [
  { value: 'separate', label: 'Panneau' },
  { value: 'price', label: 'Sur le prix' },
] as const;

function formatAxis(value: number, decimals: number): string {
  return value.toLocaleString('fr-FR', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

/** "Dernière valeur 415,21 · plus bas 232,53 · plus haut 1 345,81". */
function curveSummary(points: readonly SeriesPoint[]): string {
  const last = points[points.length - 1];
  if (!last) return 'Aucune valeur.';
  let min = last.value;
  let max = last.value;
  for (const point of points) {
    min = Math.min(min, point.value);
    max = Math.max(max, point.value);
  }
  return `${points.length} valeurs. Dernière : ${formatPrice(last.value)}. Plus bas : ${formatPrice(min)}. Plus haut : ${formatPrice(max)}.`;
}

function monthEnds(points: readonly SeriesPoint[]) {
  const ends = new Map<string, SeriesPoint>();
  for (const point of points) {
    const date = new Date(point.time * 1_000);
    ends.set(`${date.getUTCFullYear()}-${date.getUTCMonth()}`, point);
  }
  return [...ends.values()].map((point) => {
    const date = new Date(point.time * 1_000);
    return [
      `${MONTH_LABELS[date.getUTCMonth()]} ${date.getUTCFullYear()}`,
      formatPrice(point.value),
    ];
  });
}

type CurveState =
  | { readonly kind: 'none' }
  | { readonly kind: 'error'; readonly message: string }
  | { readonly kind: 'ready'; readonly points: readonly SeriesPoint[] };

function evaluate(
  source: string | null,
  candles: readonly Candle[]
): CurveState {
  if (source === null) return { kind: 'none' };
  try {
    return { kind: 'ready', points: computeCurve(source, candles) };
  } catch (error) {
    return {
      kind: 'error',
      message: error instanceof Error ? error.message : 'Formule illisible.',
    };
  }
}

interface SaveDialogProps {
  readonly source: string;
  readonly dataset: RunDataset;
  readonly onClose: () => void;
}

/** Saves the formula as a custom widget ("Mes widgets", indicators). */
function SaveFormulaDialog({ source, dataset, onClose }: SaveDialogProps) {
  const formId = useId();
  const [name, setName] = useState('');
  const create = useCreateCustomWidget();
  const showToast = useLabStore((state) => state.showToast);
  const trimmed = name.trim();

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (trimmed === '' || create.isPending) return;
    create.mutate(
      {
        name: trimmed,
        language: 'python',
        source,
        configuration: {
          description: '',
          category: 'market',
          dataset_id: dataset.id,
        },
      },
      {
        onSuccess: () => {
          showToast(
            `« ${trimmed} » enregistré dans Mes widgets et les indicateurs`,
            'success'
          );
          onClose();
        },
      }
    );
  };

  return (
    <Dialog
      title="Enregistrer la formule"
      description="Elle rejoint « Mes widgets » et peut se superposer au graphique de prix."
      onClose={onClose}
      footer={
        <>
          <Button variant="quiet" onClick={onClose}>
            Annuler
          </Button>
          <Button
            type="submit"
            form={formId}
            variant="primary"
            disabled={trimmed === ''}
            loading={create.isPending}
          >
            Enregistrer
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={submit} className="mt-4 flex flex-col gap-3">
        <label className="flex flex-col gap-1.5 text-[12.5px] font-medium text-fg">
          Nom
          <Input
            data-autofocus
            value={name}
            maxLength={150}
            placeholder="Ex. Amplitude de séance"
            onChange={(event) => setName(event.target.value)}
          />
        </label>
        <code className="rounded-lg border border-line bg-sunken px-3 py-2 font-mono text-[12px] text-fg-2">
          {source}
        </code>
        {create.isError ? (
          <p role="alert" className="m-0 text-[12px] text-loss">
            Impossible d’enregistrer la formule. Réessaie.
          </p>
        ) : null}
      </form>
    </Dialog>
  );
}

interface FormulaLabProps {
  readonly result: BacktestResult;
  readonly dataset: RunDataset;
}

function FormulaLab({ result, dataset }: FormulaLabProps) {
  const range = useMemo(() => runRange(result), [result]);
  const query = useDatasetCandles(dataset, range);
  const candles = useMemo(() => query.data?.candles ?? [], [query.data]);
  const source = useFormulaDraftStore((state) => state.source);
  const applied = useFormulaDraftStore((state) => state.applied);
  const onChart = useFormulaDraftStore((state) => state.onChart);
  const pane = useFormulaDraftStore((state) => state.pane);
  const edit = useFormulaDraftStore((state) => state.edit);
  const run = useFormulaDraftStore((state) => state.run);
  const revert = useFormulaDraftStore((state) => state.revert);
  const setOnChart = useFormulaDraftStore((state) => state.setOnChart);
  const setPane = useFormulaDraftStore((state) => state.setPane);
  const moment = useReplayMoment(result);
  const [saving, setSaving] = useState(false);
  const errorId = useId();

  const problem = useMemo(() => diagnoseFormula(source), [source]);
  const markers = useMemo(() => {
    if (!problem) return [];
    const from = lineColumnAt(source, problem.start);
    const to = lineColumnAt(source, Math.max(problem.end, problem.start + 1));
    return [
      {
        line: from.line,
        column: from.column,
        endLine: to.line,
        endColumn: to.column,
        severity: 'error' as const,
        message: problem.message,
      },
    ];
  }, [problem, source]);
  const curve = useMemo(() => evaluate(applied, candles), [applied, candles]);
  // Edited since the last run (nothing to compare before the first one).
  const changed = applied !== null && applied !== source;
  const canRevert = source !== (applied ?? DEFAULT_FORMULA);

  const runNow = () => {
    if (!problem) run();
  };
  // Ctrl/⌘ + Enter in the editor runs the formula, not the backtest.
  const onKeyDownCapture = (event: KeyboardEvent<HTMLDivElement>) => {
    if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
      event.preventDefault();
      event.stopPropagation();
      runNow();
    }
  };

  if (query.isPending) return <ResultSkeleton />;
  if (query.isError || candles.length === 0) {
    return (
      <ResultUnavailable description="Impossible de charger les bougies de ce backtest." />
    );
  }

  const where = problem ? lineColumnAt(source, problem.start) : null;

  return (
    <div className="flex h-full min-h-0 flex-col gap-2.5">
      <div className="flex flex-wrap items-center gap-1.5">
        <Tooltip content="Exécuter (Ctrl/⌘ + Entrée)">
          {(trigger) => (
            <Button
              {...trigger}
              size="sm"
              variant="primary"
              leadingIcon={<Play size={13} fill="currentColor" />}
              aria-keyshortcuts="Control+Enter Meta+Enter"
              disabled={problem !== null}
              onClick={runNow}
            >
              Exécuter
            </Button>
          )}
        </Tooltip>
        <Button
          size="sm"
          variant="quiet"
          leadingIcon={<RotateCcw size={13} />}
          disabled={!canRevert}
          onClick={revert}
        >
          Réinitialiser
        </Button>
        <Button
          size="sm"
          variant="quiet"
          leadingIcon={<Save size={13} />}
          disabled={problem !== null}
          aria-haspopup="dialog"
          onClick={() => setSaving(true)}
        >
          Enregistrer
        </Button>
        <span className="ml-auto flex items-center gap-2 text-[11.5px] text-fg-2">
          <Switch
            checked={onChart}
            onCheckedChange={setOnChart}
            aria-label="Afficher sur le graphique de prix"
          />
          <span aria-hidden="true">Graphique de prix</span>
          {onChart ? (
            <SegmentedControl
              label="Emplacement sur le graphique de prix"
              options={PANE_OPTIONS}
              value={pane}
              onValueChange={setPane}
              size="sm"
            />
          ) : null}
        </span>
      </div>

      <div
        onKeyDownCapture={onKeyDownCapture}
        className="h-[88px] shrink-0 overflow-hidden rounded-lg border border-line-strong bg-sunken focus-within:border-brand-line"
      >
        <FormulaEditor
          language="python"
          value={source}
          onChange={edit}
          markers={markers}
          compact
          tabFocusMode
          ariaLabel="Formule sur les bougies"
          placeholder="Ex. high - low"
        />
      </div>

      <div className="flex min-h-[18px] flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px]">
        {problem && where ? (
          <p id={errorId} role="alert" className="m-0 text-loss">
            Ligne {where.line}, colonne {where.column} : {problem.message}
          </p>
        ) : (
          <span className="text-fg-3">
            Champs :{' '}
            <code className="font-mono">open high low close volume</code>
            {' · '}exemples :{' '}
            {FORMULA_EXAMPLES.map((example, index) => (
              <span key={example.name}>
                {index > 0 ? ', ' : ''}
                <button
                  type="button"
                  title={example.description}
                  onClick={() => edit(example.source)}
                  className="cursor-pointer border-0 bg-transparent p-0 text-[11.5px] text-brand underline decoration-brand-line underline-offset-2"
                >
                  {example.name}
                </button>
              </span>
            ))}
          </span>
        )}
        {changed && !problem ? (
          <span className="ml-auto text-fg-3">
            Modifiée : exécute pour mettre la courbe à jour.
          </span>
        ) : null}
      </div>

      <div className="relative min-h-0 flex-1">
        {curve.kind === 'none' ? (
          <p className="m-0 grid h-full place-items-center text-center text-[12px] text-fg-3">
            Exécute la formule pour la calculer sur les {candles.length} bougies
            de {formatDatasetLabel(dataset)}.
          </p>
        ) : curve.kind === 'error' ? (
          <p
            role="alert"
            className="m-0 grid h-full place-items-center text-center text-[12px] text-loss"
          >
            {curve.message}
          </p>
        ) : (
          <ChartDataView
            label="Résultat de la formule"
            summary={curveSummary(curve.points)}
            table={{
              caption: `Résultat de ${applied ?? ''} en fin de mois`,
              headers: ['Mois', 'Valeur'],
              rows: monthEnds(curve.points),
            }}
            toolbar={
              <code className="min-w-0 truncate font-mono text-[11px] text-fg-2">
                {applied}
              </code>
            }
          >
            {(describedBy) => (
              <TimeSeriesChart
                label={`Résultat de la formule ${applied ?? ''}`}
                describedBy={describedBy}
                revealUntil={moment?.time ?? null}
                points={curve.points}
                tone="brand"
                fill="below"
                formatAxis={formatAxis}
                tooltip={(point) => [
                  { label: 'Valeur', value: formatPrice(point.value) },
                ]}
              />
            )}
          </ChartDataView>
        )}
      </div>

      {saving ? (
        <SaveFormulaDialog
          source={source}
          dataset={dataset}
          onClose={() => setSaving(false)}
        />
      ) : null}
    </div>
  );
}

/**
 * "Éditeur de formule": writes a formula on the backtest candles, shows
 * its curve, draws it on the price chart and saves it as a widget.
 */
export function FormulaEditorWidget() {
  const view = useResultView();
  const { dataset, known } = useRunDataset();
  return (
    <ResultFrame label="Éditeur de formule" busy={view.state === 'loading'}>
      {view.state === 'loading' ? <ResultSkeleton /> : null}
      {view.state === 'empty' ? (
        <ResultEmpty description="Lance un backtest pour tester une formule sur ses bougies." />
      ) : null}
      {view.state === 'error' ? <ResultError /> : null}
      {view.state === 'ready' ? (
        dataset ? (
          <FormulaLab result={view.result} dataset={dataset} />
        ) : known ? (
          <ResultUnavailable description="Les données de ce backtest ne sont plus disponibles." />
        ) : (
          <ResultSkeleton />
        )
      ) : null}
    </ResultFrame>
  );
}
