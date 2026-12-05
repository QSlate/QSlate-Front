// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { apiClient, ApiError, type APIKeyDto } from '@/shared/api';
import { renderWithQuery } from '@/shared/lib/test';

import { RunnerKeysManager } from '..';

const ACTIVE: APIKeyDto = {
  id: 'activeid0000000000000000000000000000000000',
  name: 'CI runner',
  scopes: ['runner:heartbeat', 'runner:configs:read', 'runner:results:write'],
  created_at: '2026-11-01T00:00:00Z',
  expires_at: '2099-01-01T00:00:00Z',
  revoked_at: null,
};

const REVOKED: APIKeyDto = {
  id: 'revokedid000000000000000000000000000000000',
  name: 'Old laptop',
  scopes: ['runner:heartbeat'],
  created_at: '2026-10-01T00:00:00Z',
  expires_at: '2099-01-01T00:00:00Z',
  revoked_at: '2026-11-15T00:00:00Z',
};

const SECRET = 'qsl_newkeyid.SuperSecretRandomPart';

const showModal = vi.fn(function (this: HTMLDialogElement) {
  this.open = true;
});
const close = vi.fn(function (this: HTMLDialogElement) {
  this.open = false;
});

beforeEach(() => {
  Object.defineProperties(HTMLDialogElement.prototype, {
    showModal: { configurable: true, value: showModal },
    close: { configurable: true, value: close },
  });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

function renderManager(keys: readonly APIKeyDto[] = [ACTIVE, REVOKED]) {
  const getApiKeys = vi
    .spyOn(apiClient, 'getApiKeys')
    .mockResolvedValue({ items: [...keys] });
  const onNotice = vi.fn();
  renderWithQuery(<RunnerKeysManager onNotice={onNotice} />);
  return { getApiKeys, onNotice };
}

function openCreateDialog() {
  fireEvent.click(screen.getByRole('button', { name: 'Nouvelle clé' }));
  return screen.getByRole('dialog', { name: 'Nouvelle clé API' });
}

describe('RunnerKeysManager', () => {
  it('lists keys with prefix, permissions and a text status', async () => {
    renderManager();

    const active = await screen.findByRole('row', { name: /CI runner/ });
    expect(within(active).getByText('qsl_activeid…')).toBeDefined();
    expect(within(active).getByText('Signal de vie')).toBeDefined();
    expect(within(active).getByText('Envoi des résultats')).toBeDefined();
    expect(within(active).getByText('Active')).toBeDefined();
    expect(
      within(active).getByRole('button', { name: 'Révoquer CI runner' })
    ).toBeDefined();

    const revoked = screen.getByRole('row', { name: /Old laptop/ });
    expect(within(revoked).getByText('Révoquée')).toBeDefined();
    expect(within(revoked).queryByRole('button')).toBeNull();
    expect(screen.getByText('1 active sur 2')).toBeDefined();
  });

  it('warns about a key that expires soon', async () => {
    const soon = new Date(Date.now() + 2 * 86_400_000).toISOString();
    renderManager([{ ...ACTIVE, expires_at: soon }]);

    expect(await screen.findByText('Expire dans 2 j')).toBeDefined();
  });

  it('shows an empty state', async () => {
    renderManager([]);
    expect(await screen.findByText('Aucune clé pour le moment.')).toBeDefined();
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('offers a retry when the list cannot be loaded', async () => {
    const getApiKeys = vi
      .spyOn(apiClient, 'getApiKeys')
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce({ items: [ACTIVE] });
    renderWithQuery(<RunnerKeysManager />);

    const alert = await screen.findByRole('alert');
    fireEvent.click(within(alert).getByRole('button', { name: 'Réessayer' }));

    expect(await screen.findByText('CI runner')).toBeDefined();
    expect(getApiKeys).toHaveBeenCalledTimes(2);
  });

  it('creates a read-only key and reveals its secret only on demand', async () => {
    const { getApiKeys } = renderManager();
    await screen.findByText('CI runner');
    const create = vi.spyOn(apiClient, 'createApiKey').mockResolvedValue({
      key: {
        ...ACTIVE,
        id: 'newkeyid',
        name: 'Laptop',
        scopes: ['runner:configs:read', 'runner:heartbeat'],
      },
      secret: SECRET,
    });

    const dialog = openCreateDialog();
    fireEvent.change(within(dialog).getByRole('textbox', { name: 'Nom' }), {
      target: { value: '  Laptop  ' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: '1 an' }));
    fireEvent.click(
      within(dialog).getByRole('button', { name: 'Lecture seule' })
    );
    expect(
      within(dialog).getByRole('checkbox', { name: /Envoi des résultats/ })
    ).toHaveProperty('checked', false);
    fireEvent.click(screen.getByRole('button', { name: 'Créer la clé' }));

    await waitFor(() =>
      expect(create).toHaveBeenCalledWith({
        name: 'Laptop',
        expires_in_days: 365,
        scopes: ['runner:heartbeat', 'runner:configs:read'],
      })
    );

    const reveal = await screen.findByRole('dialog', {
      name: 'Copie ta clé maintenant',
    });
    expect(within(reveal).queryByText(SECRET)).toBeNull();
    expect(within(reveal).getByText(/^qsl_newkeyid\.•+$/)).toBeDefined();
    expect(within(reveal).getByText('Lecture des configs')).toBeDefined();

    fireEvent.click(
      within(reveal).getByRole('button', { name: 'Afficher la clé' })
    );
    expect(within(reveal).getByText(SECRET)).toBeDefined();
    expect(getApiKeys).toHaveBeenCalledTimes(2);

    fireEvent.click(
      within(reveal).getByRole('button', { name: "J'ai enregistré la clé" })
    );
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('copies the secret without revealing it', async () => {
    renderManager();
    await screen.findByText('CI runner');
    vi.spyOn(apiClient, 'createApiKey').mockResolvedValue({
      key: { ...ACTIVE, id: 'newkeyid' },
      secret: SECRET,
    });
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });

    const dialog = openCreateDialog();
    fireEvent.change(within(dialog).getByRole('textbox', { name: 'Nom' }), {
      target: { value: 'CI' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Créer la clé' }));
    const reveal = await screen.findByRole('dialog', {
      name: 'Copie ta clé maintenant',
    });
    fireEvent.click(
      within(reveal).getByRole('button', { name: 'Copier la clé' })
    );

    await waitFor(() => expect(writeText).toHaveBeenCalledWith(SECRET));
    expect(
      await within(reveal).findByRole('button', { name: 'Clé copiée' })
    ).toBeDefined();
    expect(within(reveal).queryByText(SECRET)).toBeNull();
  });

  it('validates the name and the permissions before sending', async () => {
    renderManager();
    await screen.findByText('CI runner');
    const create = vi.spyOn(apiClient, 'createApiKey');

    const dialog = openCreateDialog();
    for (const checkbox of within(dialog).getAllByRole('checkbox'))
      fireEvent.click(checkbox);
    expect(
      within(dialog)
        .getByRole('button', { name: 'Personnalisé' })
        .getAttribute('aria-pressed')
    ).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: 'Créer la clé' }));

    expect(within(dialog).getByText('Donne un nom à la clé.')).toBeDefined();
    expect(
      within(dialog).getByText('Choisis au moins une permission.')
    ).toBeDefined();
    expect(
      within(dialog)
        .getByRole('textbox', { name: 'Nom' })
        .getAttribute('aria-invalid')
    ).toBe('true');
    expect(create).not.toHaveBeenCalled();
  });

  it('keeps the dialog open with the gateway reason on a 400', async () => {
    renderManager();
    await screen.findByText('CI runner');
    let reject: (error: Error) => void = () => {};
    vi.spyOn(apiClient, 'createApiKey').mockReturnValue(
      new Promise((_, fail) => {
        reject = fail;
      })
    );

    const dialog = openCreateDialog();
    fireEvent.change(within(dialog).getByRole('textbox', { name: 'Nom' }), {
      target: { value: 'CI' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Créer la clé' }));

    const pending = await screen.findByRole('button', { name: /Création…/ });
    expect(pending.hasAttribute('disabled')).toBe(true);

    reject(
      new ApiError(
        400,
        'invalid_input',
        'expires_in_days must be between 1 and 365'
      )
    );

    expect((await within(dialog).findByRole('alert')).textContent).toBe(
      'Clé refusée : expires_in_days must be between 1 and 365'
    );
    expect(screen.getByRole('dialog', { name: 'Nouvelle clé API' })).toBe(
      dialog
    );
  });

  it('revokes a key after confirmation and refreshes the list', async () => {
    const { getApiKeys, onNotice } = renderManager();
    await screen.findByText('CI runner');
    const revoke = vi
      .spyOn(apiClient, 'revokeApiKey')
      .mockResolvedValue(undefined);

    fireEvent.click(screen.getByRole('button', { name: 'Révoquer CI runner' }));
    const dialog = screen.getByRole('dialog', {
      name: 'Révoquer cette clé ?',
    });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Révoquer' }));

    await waitFor(() => expect(revoke).toHaveBeenCalledWith(ACTIVE.id));
    await waitFor(() =>
      expect(onNotice).toHaveBeenCalledWith(
        'Clé « CI runner » révoquée',
        'success'
      )
    );
    expect(getApiKeys).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('keeps the revocation dialog open when it fails', async () => {
    const { onNotice } = renderManager();
    await screen.findByText('CI runner');
    vi.spyOn(apiClient, 'revokeApiKey').mockRejectedValue(
      new ApiError(500, 'internal', 'boom')
    );

    fireEvent.click(screen.getByRole('button', { name: 'Révoquer CI runner' }));
    const dialog = screen.getByRole('dialog', {
      name: 'Révoquer cette clé ?',
    });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Révoquer' }));

    expect((await within(dialog).findByRole('alert')).textContent).toContain(
      'Impossible de révoquer la clé.'
    );
    expect(onNotice).not.toHaveBeenCalled();
  });
});
