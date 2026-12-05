// @vitest-environment jsdom
import { QueryClientProvider } from '@tanstack/react-query';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { RunDataset } from '@/entities/dataset';
import { apiClient } from '@/shared/api';
import { createTestQueryClient } from '@/shared/lib/test';

import { DatasetPicker } from '../ui/dataset-picker';

function dataset(
  id: string,
  symbol: string,
  resolution: string | null,
  source: RunDataset['source'] = 'public'
): RunDataset {
  return { id, versionId: 'v', name: id, symbol, resolution, source };
}

const BTC = dataset('btc', 'BTC/USDT@1h', '1h');
const ETH = dataset('eth', 'ETH/USDT@1h', '1h');
const AAPL = dataset('aapl', 'AAPL@1d', '1d');
const MINE = dataset('mine', 'custom:mine', null, 'custom');
const ALL = [AAPL, BTC, ETH, MINE];

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

function renderPicker(
  props: Partial<Parameters<typeof DatasetPicker>[0]> = {}
) {
  const onSelect = vi.fn();
  render(
    <QueryClientProvider client={createTestQueryClient()}>
      <DatasetPicker
        datasets={ALL}
        recent={[ETH]}
        dataset={AAPL}
        loading={false}
        missing={false}
        disabled={false}
        onSelect={onSelect}
        {...props}
      />
    </QueryClientProvider>
  );
  return { onSelect };
}

const trigger = () => screen.getByRole('button', { name: /^Données : / });
const search = () =>
  screen.getByRole('combobox', { name: 'Rechercher un symbole' });
const groups = () =>
  screen
    .getAllByRole('group')
    .filter((group) => group.closest('[role=listbox]'));

describe('DatasetPicker', () => {
  it('shows the dataset and opens a search focused on its field', () => {
    renderPicker();
    expect(trigger().getAttribute('aria-label')).toBe('Données : AAPL · 1 j');
    expect(trigger().getAttribute('aria-expanded')).toBe('false');

    fireEvent.click(trigger());
    expect(trigger().getAttribute('aria-expanded')).toBe('true');
    expect(document.activeElement).toBe(search());
  });

  it('lists the recent datasets first, then public and own data', () => {
    renderPicker();
    fireEvent.click(trigger());
    expect(
      groups().map((group) => [
        group.firstElementChild?.textContent,
        within(group)
          .getAllByRole('option')
          .map((option) => option.textContent),
      ])
    ).toEqual([
      ['Récents', ['ETH / USDT · 1 hCrypto']],
      ['Données publiques', ['AAPL · 1 jActions', 'BTC / USDT · 1 hCrypto']],
      ['Mes données', ['mineMes données']],
    ]);
    expect(
      screen
        .getByRole('option', { name: /^AAPL/ })
        .getAttribute('aria-selected')
    ).toBe('true');
  });

  it('filters by asset class', () => {
    renderPicker();
    fireEvent.click(trigger());
    fireEvent.click(screen.getByRole('button', { name: 'Crypto' }));
    expect(
      screen.getAllByRole('option').map((option) => option.textContent)
    ).toEqual(['BTC / USDT · 1 hCrypto', 'ETH / USDT · 1 hCrypto']);
    expect(screen.getByRole('status').textContent).toBe('2 résultats');
  });

  it('picks with the arrows and Enter, then gives the focus back', () => {
    const { onSelect } = renderPicker();
    fireEvent.click(trigger());
    fireEvent.keyDown(search(), { key: 'ArrowDown' });
    const active = search().getAttribute('aria-activedescendant');
    expect(active && document.getElementById(active)?.textContent).toBe(
      'AAPL · 1 jActions'
    );
    fireEvent.keyDown(search(), { key: 'ArrowDown' });
    fireEvent.keyDown(search(), { key: 'Enter' });

    expect(onSelect).toHaveBeenCalledWith('btc');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(trigger());
  });

  it('closes on Escape without picking', () => {
    const { onSelect } = renderPicker();
    fireEvent.click(trigger());
    fireEvent.keyDown(search(), { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(onSelect).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(trigger());
  });

  it('closes on Escape from the filter and keeps the tab order', () => {
    renderPicker();
    fireEvent.click(trigger());
    const crypto = screen.getByRole('button', { name: 'Crypto' });
    crypto.focus();
    fireEvent.keyDown(crypto, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(trigger());

    fireEvent.click(trigger());
    fireEvent.keyDown(search(), { key: 'Tab', shiftKey: true });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(trigger());
  });

  it('searches Market Data once typing stops and picks a result', async () => {
    const symbols = vi.spyOn(apiClient, 'getMarketSymbols').mockResolvedValue({
      items: [
        {
          symbol: 'BTC/USDT@1h',
          name: 'Bitcoin',
          dataset_id: 'btc',
          version_id: 'v',
          resolution: '1h',
          live: false,
        },
      ],
    });
    const { onSelect } = renderPicker();
    fireEvent.click(trigger());
    fireEvent.change(search(), { target: { value: 'b' } });
    fireEvent.change(search(), { target: { value: 'bitc' } });
    expect(screen.getByRole('status').textContent).toBe('Recherche…');
    expect(screen.getByRole('listbox').getAttribute('aria-busy')).toBe('true');

    const option = await screen.findByRole('option', { name: /^BTC/ });
    expect(symbols).toHaveBeenCalledTimes(1);
    expect(symbols).toHaveBeenCalledWith({ q: 'bitc', limit: 50 });
    expect(screen.queryByText('Récents')).toBeNull();
    fireEvent.click(option);
    expect(onSelect).toHaveBeenCalledWith('btc');
  });

  it('says when nothing matches', async () => {
    vi.spyOn(apiClient, 'getMarketSymbols').mockResolvedValue({ items: [] });
    renderPicker();
    fireEvent.click(trigger());
    fireEvent.change(search(), { target: { value: 'zzz' } });
    expect(
      await screen.findByText('Aucun résultat pour « zzz ».')
    ).toBeDefined();
    await waitFor(() =>
      expect(screen.getByRole('status').textContent).toBe('Aucun résultat')
    );
  });

  it('shows a placeholder while the datasets load', () => {
    renderPicker({ datasets: [], recent: [], dataset: null, loading: true });
    expect(trigger().getAttribute('aria-label')).toBe('Données : Chargement…');
    expect(trigger().getAttribute('aria-busy')).toBe('true');
    expect(trigger().hasAttribute('disabled')).toBe(true);
  });
});
