'use client';

import { type FormEvent, useId, useState } from 'react';

import {
  API_KEY_NAME_MAX_LENGTH,
  RUNNER_SCOPE_INFO,
  RUNNER_SCOPES,
  type RunnerScope,
} from '@/entities/api-key';
import { ApiError, type NewAPIKeyDto } from '@/shared/api';
import { cn, FOCUS_RING } from '@/shared/lib/class-names';
import { Button, Dialog, Input, SegmentedControl } from '@/shared/ui';

import { useCreateApiKey } from '../api/api-key-mutations';
import {
  orderScopes,
  PRESET_SCOPES,
  presetOf,
  SCOPE_PRESET_LABELS,
  type ScopePreset,
} from '../model/scope-presets';

const VALIDITY_OPTIONS = [
  { value: '30', label: '30 j' },
  { value: '90', label: '90 j' },
  { value: '365', label: '1 an' },
] as const;
type Validity = (typeof VALIDITY_OPTIONS)[number]['value'];

function isValidity(value: string): value is Validity {
  return VALIDITY_OPTIONS.some((option) => option.value === value);
}

const PRESET_OPTIONS = (['full', 'read-only', 'custom'] as const).map(
  (preset) => ({ value: preset, label: SCOPE_PRESET_LABELS[preset] })
);

function errorMessage(error: unknown): string {
  if (error instanceof ApiError && error.statusCode === 400 && error.message)
    return `Clé refusée : ${error.message}`;
  return 'Impossible de créer la clé. Vérifie ta connexion puis réessaie.';
}

interface CreateApiKeyDialogProps {
  readonly onCreated: (created: NewAPIKeyDto) => void;
  readonly onClose: () => void;
}

/** Name, validity and permissions of a new runner key. */
export function CreateApiKeyDialog({
  onCreated,
  onClose,
}: CreateApiKeyDialogProps) {
  const formId = useId();
  const nameErrorId = useId();
  const scopesErrorId = useId();
  const [name, setName] = useState('');
  const [validity, setValidity] = useState<Validity>('90');
  const [scopes, setScopes] = useState<readonly RunnerScope[]>(RUNNER_SCOPES);
  const [touched, setTouched] = useState(false);
  const create = useCreateApiKey();

  const trimmed = name.trim();
  const nameError = trimmed === '' ? 'Donne un nom à la clé.' : null;
  const scopesError =
    scopes.length === 0 ? 'Choisis au moins une permission.' : null;
  const preset = presetOf(scopes);

  const choosePreset = (next: ScopePreset) => {
    if (next !== 'custom') setScopes(PRESET_SCOPES[next]);
  };

  const toggleScope = (scope: RunnerScope, checked: boolean) => {
    setScopes((current) =>
      orderScopes(
        checked ? [...current, scope] : current.filter((s) => s !== scope)
      )
    );
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setTouched(true);
    if (nameError || scopesError || create.isPending) return;
    create.mutate(
      { name: trimmed, expiresInDays: Number(validity), scopes },
      { onSuccess: onCreated }
    );
  };

  const showNameError = touched && nameError !== null;
  const showScopesError = touched && scopesError !== null;

  return (
    <Dialog
      title="Nouvelle clé API"
      description="Une clé par runner ou par script : tu pourras la révoquer seule."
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
            loading={create.isPending}
          >
            {create.isPending ? 'Création…' : 'Créer la clé'}
          </Button>
        </>
      }
    >
      <form
        id={formId}
        noValidate
        onSubmit={submit}
        className="mt-4 flex flex-col gap-4"
      >
        {create.isError ? (
          <p
            role="alert"
            className="m-0 rounded-lg border border-loss/40 bg-loss-soft px-3 py-2 text-[12.5px] text-loss"
          >
            {errorMessage(create.error)}
          </p>
        ) : null}

        <div className="flex flex-col gap-1.5">
          <label className="flex flex-col gap-1.5 text-[12.5px] font-medium text-fg">
            Nom
            <Input
              value={name}
              maxLength={API_KEY_NAME_MAX_LENGTH}
              data-autofocus
              placeholder="Runner du laptop"
              invalid={showNameError}
              aria-describedby={showNameError ? nameErrorId : undefined}
              onChange={(event) => setName(event.target.value)}
            />
          </label>
          {showNameError ? (
            <span id={nameErrorId} className="text-[11.5px] text-loss">
              {nameError}
            </span>
          ) : null}
        </div>

        <div className="flex items-center justify-between gap-3 text-[12.5px] font-medium text-fg">
          Validité
          <SegmentedControl
            label="Validité de la clé"
            options={VALIDITY_OPTIONS}
            value={validity}
            onValueChange={(value) => {
              if (isValidity(value)) setValidity(value);
            }}
            mono
          />
        </div>

        <fieldset
          aria-describedby={showScopesError ? scopesErrorId : undefined}
          className="m-0 flex flex-col gap-2.5 border-0 p-0"
        >
          <div className="flex items-center justify-between gap-3">
            <legend className="p-0 text-[12.5px] font-medium text-fg">
              Permissions
            </legend>
            <SegmentedControl
              label="Préréglage des permissions"
              options={PRESET_OPTIONS}
              value={preset}
              onValueChange={choosePreset}
              size="sm"
            />
          </div>
          <ul className="m-0 flex list-none flex-col gap-1 rounded-xl border border-line bg-sunken p-1.5">
            {RUNNER_SCOPES.map((scope) => {
              const info = RUNNER_SCOPE_INFO[scope];
              return (
                <li key={scope}>
                  <label className="flex cursor-pointer items-start gap-2.5 rounded-lg px-2 py-1.5 hover:bg-surface">
                    <input
                      type="checkbox"
                      checked={scopes.includes(scope)}
                      onChange={(event) =>
                        toggleScope(scope, event.target.checked)
                      }
                      className={cn(
                        FOCUS_RING,
                        'mt-[3px] size-4 shrink-0 cursor-pointer accent-brand'
                      )}
                    />
                    <span className="flex min-w-0 flex-col gap-px">
                      <span className="text-[12.5px] font-medium text-fg">
                        {info.label}{' '}
                        <code className="font-mono text-[11px] font-normal text-fg-3">
                          {scope}
                        </code>
                      </span>
                      <span className="text-[11.5px] text-fg-3">
                        {info.description}
                      </span>
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
          {showScopesError ? (
            <span id={scopesErrorId} className="text-[11.5px] text-loss">
              {scopesError}
            </span>
          ) : null}
        </fieldset>
      </form>
    </Dialog>
  );
}
