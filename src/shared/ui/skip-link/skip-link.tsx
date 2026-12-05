/** Id of the <main> landmark each layout renders, target of the skip link. */
export const MAIN_CONTENT_ID = 'main-content';

/**
 * First focusable element of a layout: hidden until focused with Tab, it
 * jumps over the navigation and toolbars to the main content (WCAG 2.4.1).
 */
export function SkipLink() {
  return (
    <a
      href={`#${MAIN_CONTENT_ID}`}
      className="sr-only transition-none focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[100] focus:rounded-lg focus:bg-fg focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-canvas focus:shadow-pop"
    >
      Aller au contenu principal
    </a>
  );
}
