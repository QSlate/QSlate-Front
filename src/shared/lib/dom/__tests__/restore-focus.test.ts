// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';

import { restoreFocus } from '../restore-focus';

afterEach(() => {
  document.body.innerHTML = '';
});

describe('restoreFocus', () => {
  it('gives the focus back to the opener still on the page', () => {
    document.body.innerHTML = '<button id="opener">Ouvrir</button>';
    const opener = document.getElementById('opener');
    restoreFocus(opener);
    expect(document.activeElement).toBe(opener);
  });

  it('falls back into the topmost layer still open when the opener is gone', () => {
    document.body.innerHTML = `
      <dialog open id="under"><button>Fond</button></dialog>
      <dialog open id="top"><span>Texte</span><button disabled>Off</button><button id="first">Fermer</button></dialog>
      <dialog id="closed"><button>Fermé</button></dialog>`;
    const removed = document.createElement('button');
    restoreFocus(removed);
    expect(document.activeElement?.id).toBe('first');
  });

  it('falls back to the main landmark without opener nor open layer', () => {
    document.body.innerHTML =
      '<nav><a href="/">Accueil</a></nav><main id="main" tabindex="-1"></main>';
    restoreFocus(null);
    expect(document.activeElement?.id).toBe('main');
  });

  it('leaves the focus alone on a page without focusable landmark', () => {
    document.body.innerHTML = '<main></main><button>Ailleurs</button>';
    restoreFocus(null);
    expect(document.activeElement).toBe(document.body);
  });
});
