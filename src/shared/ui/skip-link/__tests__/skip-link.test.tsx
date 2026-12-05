// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { MAIN_CONTENT_ID, SkipLink } from '../skip-link';

afterEach(cleanup);

describe('SkipLink', () => {
  it('jumps to the main landmark and shows only when focused', () => {
    render(
      <>
        <SkipLink />
        <nav>
          <a href="/lab">Lab</a>
        </nav>
        <main id={MAIN_CONTENT_ID} tabIndex={-1} />
      </>
    );
    const link = screen.getByRole('link', {
      name: 'Aller au contenu principal',
    });
    expect(link.getAttribute('href')).toBe(`#${MAIN_CONTENT_ID}`);
    expect(link.className).toContain('sr-only');
    expect(link.className).toContain('focus:not-sr-only');
    expect(screen.getAllByRole('link')[0]).toBe(link);
  });
});
