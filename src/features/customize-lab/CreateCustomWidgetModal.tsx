'use client';

import { ChevronRight, Play } from 'lucide-react';
import dynamic from 'next/dynamic';
import { type CSSProperties, useId, useRef, useState } from 'react';

import { useRunDatasets } from '@/entities/dataset';
import { WIDGET_CATEGORY_LABELS } from '@/entities/widget';
import { type CustomWidget, type CustomWidgetInput } from '@/shared/api';
import { Button, Dialog, InfoTip, Input, SegmentedControl } from '@/shared/ui';

import { FORMULA_EXAMPLES } from './model/formula-preview';
import { useCustomWidgetSession } from './model/use-custom-widget-session';
import { useFormulaData } from './model/use-formula-data';
import { FormulaChart } from './ui/formula-chart';
import { PreviewDatasetSelect } from './ui/preview-dataset-select';
import styles from './ui/widget-controls.module.css';

const FormulaEditor = dynamic(
  () =>
    import('@/shared/ui/code-editor').then(
      (module) => module.MonacoEditorWrapper
    ),
  { ssr: false }
);
const categories = Object.entries(WIDGET_CATEGORY_LABELS).map(
  ([value, label]) => ({ value, label })
);
const labelClass =
  'flex min-w-0 flex-col gap-1.5 text-[12.5px] font-medium text-fg';
interface CreateCustomWidgetModalProps {
  readonly onClose: () => void;
  readonly onPlace: (widget: CustomWidget) => Promise<void>;
  readonly datasetId?: string | null | undefined;
}

export function CreateCustomWidgetModal({
  onClose,
  onPlace,
  datasetId,
}: CreateCustomWidgetModalProps) {
  const formId = useId();
  const datasets = useRunDatasets();
  const [selectedId, selectDataset] = useState<string | null>(null);
  const dataset =
    datasets.data?.find((item) => item.id === (selectedId ?? datasetId)) ??
    datasets.data?.[0] ??
    null;
  const data = useFormulaData(dataset);
  const [name, setName] = useState('');
  const [category, setCategory] = useState('performance');
  const [description, setDescription] = useState('');
  const [source, setSource] = useState('');
  const previewPanel = useRef<HTMLElement>(null);
  const input: CustomWidgetInput = {
    name: name.trim(),
    language: 'python',
    source,
    configuration: {
      description: description.trim(),
      category,
      dataset_id: dataset?.id ?? null,
    },
  };
  const sourceValid =
    source.trim() !== '' &&
    new TextEncoder().encode(source).byteLength <= 100000;
  const valid = name.trim() !== '' && sourceValid;
  const session = useCustomWidgetSession({
    input,
    dataset,
    bars: data.bars,
    dataError: data.error,
    onPlace,
    onClose,
  });
  const { busy, created, current, close } = session;
  const closingPrices =
    data.bars?.map(({ time, close }) => ({ time, value: close })) ?? [];
  const result = current?.points;
  const hasResult = Boolean(result?.length);
  const points = result?.length ? result : closingPrices;
  const chartLabel = hasResult ? 'Résultat de la formule' : 'Cours de clôture';
  const message =
    data.pending || datasets.isLoading
      ? 'Chargement des bougies…'
      : data.error || datasets.isError
        ? 'Données de marché indisponibles.'
        : !dataset
          ? 'Ajoute un jeu de données pour tester la formule.'
          : 'Aucune bougie disponible sur cette période.';
  const locked = busy || Boolean(created);

  function testFormula() {
    session.runPreview();
    if (window.matchMedia?.('(max-width: 767px)').matches) {
      previewPanel.current?.scrollIntoView({ block: 'nearest' });
    }
  }

  return (
    <Dialog
      title="Créer un widget personnalisé"
      description="Définis ta métrique et teste-la sur les bougies de ton choix."
      onClose={close}
      className="qs-formula-dialog [--dialog-width:min(900px,calc(100vw-24px))] sm:[--dialog-padding:26px]"
      footer={
        <>
          <Button variant="quiet" disabled={busy} onClick={close}>
            Fermer
          </Button>
          <Button
            form={formId}
            type="submit"
            variant="primary"
            disabled={!valid || busy}
            loading={session.saving}
          >
            {created ? 'Ajouter au dashboard' : 'Enregistrer le widget'}
          </Button>
        </>
      }
    >
      <form
        id={formId}
        onSubmit={(event) => {
          event.preventDefault();
          if (valid && !busy) session.save();
        }}
        className="mt-5 grid items-start gap-5 md:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] md:gap-7"
      >
        <div className="flex min-w-0 flex-col gap-4">
          <fieldset
            disabled={locked}
            className="m-0 grid min-w-0 gap-3.5 border-0 p-0"
          >
            <label className={labelClass}>
              Nom du widget
              <Input
                required
                data-autofocus
                maxLength={150}
                placeholder="Ex. Amplitude de séance"
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
            </label>
            <div
              className={labelClass}
              style={
                {
                  '--metric-index': categories.findIndex(
                    (option) => option.value === category
                  ),
                  '--metric-count': categories.length,
                } as CSSProperties
              }
            >
              <span>Catégorie de métrique</span>
              <SegmentedControl
                label="Catégorie de métrique"
                value={category}
                onValueChange={setCategory}
                options={categories}
                className={styles.categories}
              />
            </div>
            <details className="group">
              <summary className="flex w-fit cursor-pointer list-none items-center gap-1 rounded-sm text-xs font-medium text-fg-2 outline-brand hover:text-fg [&::-webkit-details-marker]:hidden">
                <ChevronRight
                  size={14}
                  className="motion-safe:transition-transform group-open:rotate-90"
                  aria-hidden="true"
                />
                Description <span className="font-normal">· facultative</span>
              </summary>
              <Input
                aria-label="Description"
                frameClassName="mt-2"
                maxLength={700}
                placeholder="Que mesure ce widget ?"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
              />
            </details>
          </fieldset>
          <section
            aria-label="Édition de la formule"
            className="min-w-0 border-t border-line pt-4"
          >
            <header className="mb-2 flex items-baseline justify-between">
              <h3 className="text-[14px] font-semibold">Formule</h3>
              <span className="font-mono text-[11px] text-fg-2">Python</span>
            </header>
            <div
              className="h-[94px] overflow-hidden rounded-lg border border-line-strong bg-sunken focus-within:border-brand-line"
              inert={locked}
            >
              <FormulaEditor
                language="python"
                value={source}
                onChange={setSource}
                placeholder="Ex. high - low"
                compact
                tabFocusMode
                ariaLabel="Formule Python"
              />
            </div>
            <p className="mt-2 text-[11px] text-fg-2">
              Champs disponibles · <code>open, high, low, close, volume</code>
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
              <span className="text-fg-2">Insérer un exemple</span>
              {FORMULA_EXAMPLES.map((example) => (
                <button
                  key={example.name}
                  type="button"
                  disabled={locked}
                  onClick={() => setSource(example.source)}
                  title={example.description}
                  className="rounded px-1 py-1 font-medium text-brand underline decoration-brand-line underline-offset-4 outline-brand hover:decoration-current"
                >
                  {example.name}
                </button>
              ))}
            </div>
            {source && !sourceValid && (
              <p role="alert" className="mt-2 text-xs text-loss">
                Saisis une formule de 1 à 100 000 octets.
              </p>
            )}
            <div className="mt-4 flex items-center gap-2">
              <Button
                leadingIcon={<Play size={13} />}
                disabled={!sourceValid || !dataset || locked || data.pending}
                loading={session.previewing}
                onClick={testFormula}
              >
                Tester la formule
              </Button>
              <InfoTip
                label="Fonctionnement du test"
                content="L’aperçu local calcule une valeur par bougie. Le test serveur enregistre une version temporaire de la formule, puis l’archive."
              />
            </div>
          </section>
        </div>
        <section
          ref={previewPanel}
          aria-label="Aperçu local"
          className="min-w-0 self-stretch rounded-xl border border-line bg-sunken p-4 sm:p-5"
        >
          <h3 className="text-[15px] font-semibold tracking-tight">
            Aperçu local
          </h3>
          <div className="mt-4 mb-5 grid gap-1.5">
            <span className="text-xs text-fg-2">Jeu de données</span>
            {dataset ? (
              <PreviewDatasetSelect
                datasets={datasets.data ?? []}
                dataset={dataset}
                onChange={selectDataset}
                disabled={locked}
              />
            ) : (
              <p className="text-xs text-fg-2">{message}</p>
            )}
          </div>
          <div className="border-t border-line pt-4">
            <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-2">
              <p aria-live="polite" className="text-[13px] font-medium">
                {chartLabel}
              </p>
              {points.length > 0 && (
                <span className="text-[11px] text-fg-2">
                  {points.length} bougie{points.length > 1 ? 's' : ''}
                </span>
              )}
            </div>
            {points.length > 0 ? (
              <div className="h-[162px]">
                <FormulaChart
                  key={chartLabel}
                  points={points}
                  reference={!hasResult}
                />
              </div>
            ) : (
              <div className="grid min-h-[140px] place-items-center text-center text-xs text-fg-2">
                {dataset && message}
              </div>
            )}
            <div
              role="status"
              className="mt-4 text-xs leading-relaxed text-fg-2"
            >
              {current ? (
                <>
                  {current.message || 'Courbe calculée localement.'}
                  {session.serverStatus && <p>{session.serverStatus}</p>}
                </>
              ) : session.hasPreview ? (
                'Relance le test pour afficher ta nouvelle courbe.'
              ) : (
                'Teste la formule pour afficher ton indicateur à la place du cours de clôture.'
              )}
            </div>
          </div>
        </section>
        {session.cleanupFailed && (
          <p role="alert" className="text-xs text-loss md:col-span-2">
            Archivage du test impossible. Réessaie de fermer.
          </p>
        )}
        {session.saveFailed && (
          <p role="alert" className="text-xs text-loss md:col-span-2">
            {created
              ? 'Widget enregistré. L’ajout au dashboard a échoué. Tu peux le réessayer.'
              : 'Impossible d’enregistrer le widget. Vérifie les champs et réessaie.'}
          </p>
        )}
      </form>
    </Dialog>
  );
}
