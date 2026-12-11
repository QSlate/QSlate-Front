const FOCUSABLE =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Gives the focus back once a layer (dialog, drawer) has closed: to the
 * element that opened it when it is still on the page, else into the
 * topmost layer still open (a drawer under a confirmation), else to the
 * focusable <main> landmark: the focus never falls back to the start of
 * the page.
 */
export function restoreFocus(
  previous: Element | null,
  options?: FocusOptions
): void {
  if (previous instanceof HTMLElement && previous.isConnected) {
    previous.focus(options);
    return;
  }
  const layers = document.querySelectorAll<HTMLDialogElement>('dialog[open]');
  const layer = layers[layers.length - 1];
  if (layer) {
    layer.querySelector<HTMLElement>(FOCUSABLE)?.focus(options);
    return;
  }
  document.querySelector<HTMLElement>('main[tabindex]')?.focus(options);
}
