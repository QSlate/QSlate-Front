// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { ChartDataTable } from '..';

afterEach(() => {
  cleanup();
});

const PROPS = {
  caption: 'Capital en fin de mois',
  headers: ['Mois', 'Capital (USD)'],
  rows: [
    ['janv. 2025', '10 000'],
    ['févr. 2025', '10 400'],
  ],
  summary: 'Le capital passe de 10 000 à 10 400 USD.',
  summaryId: 'capital-summary',
} as const;

describe('ChartDataTable', () => {
  it('is a named region hidden from sight with row and column headers', () => {
    render(<ChartDataTable {...PROPS} />);

    const region = screen.getByRole('region', {
      name: 'Capital en fin de mois',
    });
    expect(region.className).toContain('sr-only');
    expect(
      screen.getByRole('table', { name: 'Capital en fin de mois' })
    ).toBeTruthy();
    expect(
      screen.getAllByRole('columnheader').map((cell) => cell.textContent)
    ).toEqual(['Mois', 'Capital (USD)']);
    expect(
      screen.getAllByRole('rowheader').map((cell) => cell.textContent)
    ).toEqual(['janv. 2025', 'févr. 2025']);
    expect(document.getElementById('capital-summary')?.textContent).toBe(
      PROPS.summary
    );
    expect(region.querySelector('[tabindex]')).toBeNull();
  });

  it('shows the table on screen and makes its scroll area focusable', () => {
    render(<ChartDataTable {...PROPS} visible />);

    const region = screen.getByRole('region', {
      name: 'Capital en fin de mois',
    });
    expect(region.className).not.toContain('sr-only');
    expect(region.querySelector('[tabindex="0"]')).not.toBeNull();
    expect(screen.getByText('10 400').tagName).toBe('TD');
  });
});
