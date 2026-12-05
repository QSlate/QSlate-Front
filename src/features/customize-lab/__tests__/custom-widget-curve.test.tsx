// @vitest-environment jsdom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { apiClient, type CustomWidget } from '@/shared/api';
import { renderWithQuery } from '@/shared/lib/test';

import { CustomWidgetCurve } from '..';

const HOUR = 3_600;
const START = Date.UTC(2025, 2, 18, 12) / 1_000;

const WIDGET: CustomWidget = {
  id: 'w1',
  version_id: 'v1',
  kind: 'custom',
  name: 'Amplitude',
  language: 'python',
  source: 'high - low',
  configuration: { dataset_id: 'public-btc' },
  created_at: '',
  updated_at: '',
};

function mockMarket() {
  vi.spyOn(apiClient, 'getMarketSymbols').mockResolvedValue({
    items: [
      {
        symbol: 'BTC/USDT@1h',
        name: 'Bitcoin',
        dataset_id: 'public-btc',
        version_id: 'v1',
        resolution: '1h',
        live: false,
      },
    ],
  });
  vi.spyOn(apiClient, 'getMarketHistory').mockResolvedValue({
    symbol: 'BTC/USDT',
    resolution: '1h',
    items: [
      ['110', '95'],
      ['120', '100'],
      ['115', '105'],
    ].map(([high, low], index) => ({
      time: new Date((START + index * HOUR) * 1_000).toISOString(),
      open: '100',
      high: high ?? '0',
      low: low ?? '0',
      close: '100',
      volume: '1',
    })),
    next_cursor: null,
  });
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('CustomWidgetCurve', () => {
  it('links the curve to a summary of its values', async () => {
    mockMarket();
    renderWithQuery(<CustomWidgetCurve widget={WIDGET} />);

    const chart = await screen.findByRole('img', {
      name: /Courbe de 3 valeurs/u,
    });
    const summary = document.getElementById(
      chart.getAttribute('aria-describedby') ?? ''
    );
    expect(summary?.textContent).toMatch(
      /^3 valeurs sur BTC \/ USDT · 1 h, .* Dernière : 10\. Plus bas : 10 .* Plus haut : 20 /u
    );
    // The hidden table is there for screen readers.
    expect(
      screen.getByRole('region', { name: /^Valeurs de Amplitude sur/u })
        .className
    ).toContain('sr-only');
  });

  it('shows the values on screen in the data view, newest first', async () => {
    mockMarket();
    renderWithQuery(<CustomWidgetCurve widget={WIDGET} />);
    await screen.findByRole('img', { name: /Courbe de 3 valeurs/u });

    fireEvent.click(screen.getByRole('button', { name: 'Données' }));

    expect(screen.queryByRole('img')).toBeNull();
    const region = screen.getByRole('region', {
      name: /^Valeurs de Amplitude sur/u,
    });
    expect(region.className).not.toContain('sr-only');
    expect(screen.getAllByRole('cell').map((cell) => cell.textContent)).toEqual(
      ['10', '20', '15']
    );
    expect(
      screen
        .getByRole('button', { name: 'Données' })
        .getAttribute('aria-pressed')
    ).toBe('true');
  });
});
