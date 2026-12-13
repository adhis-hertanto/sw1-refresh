/**
 * Menu island: opens and closes the full-page panel the header's Menu button (below 1024px) opens.
 *
 * - The Menu button (`[data-menu-toggle]`) opens; the close button, Esc or a click on a link closes.
 *   Resizing to desktop width closes it at once.
 * - Focus moves to the first link on open and returns to the Menu button on close; Tab is
 *   trapped inside the panel and the rest of the page is made inert while open.
 * - Page scroll is locked while open (the panel scrolls inside itself).
 * - The panel fades in and out; reduced motion skips it. Leaving the page (a link in the panel, or
 *   restoring the page from the back/forward cache) always leaves it closed.
 *
 * Markup contract: `[data-menu]` root (id referenced by the toggle's aria-controls) containing
 * `[data-menu-panel]` and `[data-menu-close]`.
 */

const FOCUSABLE = 'a[href], button:not([disabled])';

/** Reads a CSS time custom property (e.g. "0.55s") as milliseconds. */
function readDuration(element: Element, name: string): number {
  const value = getComputedStyle(element).getPropertyValue(name).trim();
  return value.endsWith('ms') ? parseFloat(value) : parseFloat(value) * 1000;
}

function setupMenu(root: HTMLElement): void {
  if (root.dataset.menuReady) return;
  root.dataset.menuReady = 'true';

  const panel = root.querySelector<HTMLElement>('[data-menu-panel]');
  const closeButton = root.querySelector<HTMLElement>('[data-menu-close]');
  const toggles = document.querySelectorAll<HTMLElement>(`[data-menu-toggle][aria-controls="${root.id}"]`);
  if (!panel || !closeButton || !toggles.length) return;

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const lockedStyles = { htmlOverflow: '', bodyOverflow: '', scrollbarGutter: '' };
  const desktop = window.matchMedia('(min-width: 1024px)');
  const inertedSiblings: Element[] = [];
  let isOpen = false;
  let animation: Animation | null = null;

  const setExpanded = (value: boolean): void => {
    toggles.forEach((toggle) => toggle.setAttribute('aria-expanded', String(value)));
  };

  const lockPage = (): void => {
    const html = document.documentElement;
    lockedStyles.htmlOverflow = html.style.overflow;
    lockedStyles.bodyOverflow = document.body.style.overflow;
    lockedStyles.scrollbarGutter = html.style.scrollbarGutter;
    if (window.innerWidth > html.clientWidth) html.style.scrollbarGutter = 'stable';
    html.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';
    for (const child of Array.from(document.body.children)) {
      if (child === root || child.tagName === 'SCRIPT' || (child as HTMLElement).inert) continue;
      (child as HTMLElement).inert = true;
      inertedSiblings.push(child);
    }
  };

  const unlockPage = (): void => {
    const html = document.documentElement;
    html.style.overflow = lockedStyles.htmlOverflow;
    document.body.style.overflow = lockedStyles.bodyOverflow;
    html.style.scrollbarGutter = lockedStyles.scrollbarGutter;
    for (const child of inertedSiblings.splice(0)) (child as HTMLElement).inert = false;
  };

  /** Fades the root in (`to` 1) or out (`to` 0); resolves immediately under reduced motion. */
  const fade = (to: 0 | 1): Promise<void> => {
    animation?.cancel();
    if (reducedMotion.matches) return Promise.resolve();
    const run = root.animate([{ opacity: 1 - to }, { opacity: to }], {
      duration: readDuration(root, '--duration-fast'),
      easing: getComputedStyle(root).getPropertyValue('--ease-out').trim() || 'ease-out',
    });
    animation = run;
    return run.finished.then(
      () => undefined,
      () => undefined,
    );
  };

  const open = (): void => {
    if (isOpen) return;
    isOpen = true;
    root.hidden = false;
    root.inert = false;
    panel.scrollTop = 0;
    setExpanded(true);
    lockPage();
    void fade(1);
    (panel.querySelector<HTMLElement>('nav a[href]') ?? closeButton).focus({ preventScroll: true });
  };

  const close = (restoreFocus = true, instant = false): void => {
    if (!isOpen) return;
    isOpen = false;
    setExpanded(false);
    unlockPage();
    if (restoreFocus) toggles[0]?.focus();
    const hide = (): void => {
      if (isOpen) return;
      root.hidden = true;
      root.inert = true;
    };
    if (instant) {
      animation?.cancel();
      hide();
    } else {
      void fade(0).then(hide);
    }
  };

  const trapFocus = (event: KeyboardEvent): void => {
    const items = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE));
    const first = items[0];
    const last = items[items.length - 1];
    if (!first || !last) return;
    const active = document.activeElement;
    if (event.shiftKey && (active === first || !panel.contains(active))) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && (active === last || !panel.contains(active))) {
      event.preventDefault();
      first.focus();
    }
  };

  toggles.forEach((toggle) => toggle.addEventListener('click', open));
  closeButton.addEventListener('click', () => close());
  root.addEventListener('click', (event) => {
    if ((event.target as Element).closest('a[href]')) close(false);
  });
  desktop.addEventListener('change', () => {
    if (desktop.matches) close(false, true);
  });
  // A link in the menu starts closing it as the page is left. Make sure the page the view transition
  // photographs (and the one the back button restores) is without the panel.
  const settle = (): void => {
    if (isOpen) close(false, true);
    else if (!root.hidden) {
      animation?.cancel();
      root.hidden = true;
      root.inert = true;
    }
  };
  window.addEventListener('pageswap', settle);
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) settle();
  });
  document.addEventListener('keydown', (event) => {
    if (!isOpen) return;
    if (event.key === 'Escape') close();
    else if (event.key === 'Tab') trapFocus(event);
  });
}

export function initMenu(): void {
  document.querySelectorAll<HTMLElement>('[data-menu]').forEach(setupMenu);
}
