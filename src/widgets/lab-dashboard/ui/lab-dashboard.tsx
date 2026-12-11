'use client';

import { LayoutDashboard, LayoutGrid, Plus } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { customWidgetType } from '@/entities/widget';
import { useIndicatorStore } from '@/features/chart-indicators';
import {
  DeleteCustomWidgetDialog,
  formulaInstances,
  useCustomWidgets,
  useDashboardInstances,
  useDashboardStore,
} from '@/features/customize-lab';
import { useLabStore } from '@/features/lab-state';
import type { InstalledWidget } from '@/shared/api';
import { cn } from '@/shared/lib/class-names';
import { isEscapeConsumed } from '@/shared/lib/dom';
import { Button, EmptyState, Kbd, Tooltip } from '@/shared/ui';

import type { WidgetComponents } from '../model/types';
import { useDashboardEditor } from '../model/use-dashboard-editor';
import { DashboardGridLazy } from './dashboard-grid-lazy';
import { useExitEditMode } from './exit-edit-dialog';
import { WidgetCatalogDrawer } from './widget-catalog-drawer';

interface LabDashboardProps {
  readonly components: WidgetComponents;
}

/** The customizable result dashboard of the Lab page. */
export function LabDashboard({ components }: LabDashboardProps) {
  const editor = useDashboardEditor();
  const { layout, editing, catalogOpen } = editor;
  const catalog = useCustomWidgets(catalogOpen);
  const instances = useDashboardInstances(editor.active?.id);
  const exit = useExitEditMode(editor);
  const { request: requestExit, confirming } = exit;
  const [deleting, setDeleting] = useState<InstalledWidget | null>(null);
  const addWidgetButton = useRef<HTMLButtonElement>(null);
  const removeFormulaLayers = useIndicatorStore((state) => state.removeFormula);
  const showToast = useLabStore((state) => state.showToast);

  const handleDeleted = (widget: InstalledWidget) => {
    removeFormulaLayers(widget.id);
    setDeleting(null);
    showToast(`« ${widget.name} » supprimé`, 'success');
  };

  useEffect(() => {
    if (!editing) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      if (isEscapeConsumed() || catalogOpen || confirming) return;
      // Another modal layer owns this Escape.
      if (document.querySelector('dialog[open]')) return;
      // The confirmation may open during this keydown: without this, the
      // browser's Escape default action would cancel it at once.
      event.preventDefault();
      requestExit();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [catalogOpen, confirming, editing, requestExit]);

  return (
    <section
      aria-label="Dashboard"
      data-lab-tour-target="workspace"
      className={cn(
        'relative flex-1 px-[22px] pb-6 pt-3.5',
        editing &&
          'before:pointer-events-none before:absolute before:inset-x-[14px] before:bottom-0 before:top-1.5 before:rounded-[14px] before:bg-[radial-gradient(var(--line-strong)_1px,transparent_1.4px)] before:bg-[length:calc(100%/12)_56px] before:opacity-90'
      )}
    >
      <p id="qs-dashboard-keys" className="sr-only">
        Flèches pour déplacer, Maj + flèches pour redimensionner, Suppr pour
        retirer le widget.
      </p>
      {layout.length === 0 ? (
        <EmptyState
          icon={<LayoutGrid />}
          title="Ton dashboard est vide"
          description="Ajoute des widgets pour explorer les résultats de tes backtests."
          action={
            <Button
              leadingIcon={<Plus size={15} />}
              data-lab-tour-target={editing ? 'add-widget' : undefined}
              onClick={editor.openCatalog}
            >
              Ajouter un widget
            </Button>
          }
        />
      ) : (
        <DashboardGridLazy
          layout={layout}
          editing={editing}
          components={components}
          versions={
            new Map(
              instances.data &&
                formulaInstances(instances.data).map((item) => [
                  customWidgetType(item.widget_id),
                  item.widget_version_id,
                ])
            )
          }
          onChange={editor.change}
          onRemove={editor.remove}
          onEmptied={() => addWidgetButton.current?.focus()}
        />
      )}
      {editing ? (
        <div
          role="toolbar"
          aria-label="Mode personnalisation"
          className="sticky bottom-4 z-[8] mx-auto mt-4 flex w-fit max-w-full flex-wrap items-center justify-center gap-2.5 rounded-[14px] border border-line-strong bg-[color-mix(in_srgb,var(--raised)_85%,transparent)] py-2 pl-4 pr-2 text-[12.5px] text-fg-2 shadow-pop backdrop-blur-[14px]"
        >
          <LayoutDashboard
            size={15}
            className="text-brand"
            aria-hidden="true"
          />
          {editor.saveError ? (
            <span role="alert" className="font-medium text-loss">
              {editor.saveError}
            </span>
          ) : (
            <span>
              <b className="font-semibold text-fg">Mode personnalisation</b>
              <span className="max-2xl:hidden">
                {' · '}glisse pour déplacer, tire le coin pour redimensionner ·{' '}
                <Kbd>Maj</Kbd> + flèches au clavier · <Kbd>Échap</Kbd> pour
                quitter
              </span>
            </span>
          )}
          <Button
            ref={addWidgetButton}
            size="sm"
            variant="secondary"
            leadingIcon={<Plus size={13} />}
            onClick={editor.openCatalog}
          >
            Ajouter un widget
          </Button>
          <Button
            size="sm"
            variant="quiet"
            onClick={editor.cancel}
            disabled={editor.saving}
          >
            Annuler
          </Button>
          <Button size="sm" onClick={editor.save} disabled={editor.saving}>
            {editor.saving
              ? 'Enregistrement…'
              : editor.saveError
                ? 'Réessayer'
                : 'Enregistrer'}
          </Button>
        </div>
      ) : null}
      {exit.dialog}
      <WidgetCatalogDrawer
        open={editor.catalogOpen}
        onClose={editor.closeCatalog}
        placed={layout.map((item) => item.i)}
        onAdd={editor.add}
        onDelete={setDeleting}
        customWidgets={catalog.data}
        catalogError={catalog.isError}
        catalogLoading={catalog.isLoading}
      />
      {deleting ? (
        <DeleteCustomWidgetDialog
          widget={deleting}
          onDeleted={handleDeleted}
          onClose={() => setDeleting(null)}
        />
      ) : null}
    </section>
  );
}

/** Header toggle entering or leaving the edit mode. */
export function CustomizeDashboardButton() {
  const editor = useDashboardEditor();
  const exit = useExitEditMode(editor);
  // The header spans both the first-run welcome and the dashboard.
  const stopEditing = useDashboardStore((state) => state.stopEditing);
  useEffect(() => stopEditing, [stopEditing]);
  return (
    <>
      <Tooltip
        content={
          editor.editing
            ? 'Quitter la personnalisation'
            : 'Personnaliser le dashboard'
        }
      >
        {(triggerProps) => (
          <Button
            {...triggerProps}
            variant="secondary"
            leadingIcon={<LayoutDashboard size={15} />}
            data-lab-tour-target={
              editor.editing ? 'customize-editing' : 'customize'
            }
            aria-label="Personnaliser"
            aria-pressed={editor.editing}
            onClick={editor.editing ? exit.request : editor.start}
            className="max-[389px]:w-[34px] max-[389px]:px-0"
          >
            <span className="hidden min-[390px]:inline">Personnaliser</span>
          </Button>
        )}
      </Tooltip>
      {exit.dialog}
    </>
  );
}
