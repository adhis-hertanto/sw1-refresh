/**
 * Menu island: opens and closes the panel the header pill expands into.
 *
 * - Hamburger (`[data-menu-toggle]`) opens; close button, Esc, a click outside the panel
 *   or a click on a link closes.
 * - Focus moves to the first link on open and returns to the hamburger on close; Tab is
 *   trapped inside the panel and the rest of the page is made inert while open.
 * - Page scroll is locked while open.
 * - The panel animates from the pill's size to its own (and back); reduced motion skips it.
 *
 * Markup contract: `[data-menu]` root (id referenced by the toggle's aria-controls) containing
 * `[data-menu-panel]` and `[data-menu-close]`; the pill is `[data-header]`.
 */

const FOCUSABLE = 'a[href], button:not([disabled])';

interface Size {
  width: number;
  height: number;
}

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
  const pill = document.querySelector<HTMLElement>('[data-header]');
  if (!panel || !closeButton || toggles.length === 0 || !pill) return;

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const lockedStyles = { overflow: '', scrollbarGutter: '' };
  const inertedSiblings: Element[] = [];
  let isOpen = false;
  let animation: Animation | null = null;

  const setExpanded = (value: boolean): void => {
    toggles.forEach((toggle) => toggle.setAttribute('aria-expanded', String(value)));
  };

  const lockPage = (): void => {
    const html = document.documentElement;
    lockedStyles.overflow = html.style.overflow;
    lockedStyles.scrollbarGutter = html.style.scrollbarGutter;
    if (window.innerWidth > html.clientWidth) html.style.scrollbarGutter = 'stable';
    html.style.overflow = 'hidden';
    for (const child of Array.from(document.body.children)) {
      if (child === root || child.tagName === 'SCRIPT' || (child as HTMLElement).inert) continue;
      (child as HTMLElement).inert = true;
      inertedSiblings.push(child);
    }
  };

  const unlockPage = (): void => {
    const html = document.documentElement;
    html.style.overflow = lockedStyles.overflow;
    html.style.scrollbarGutter = lockedStyles.scrollbarGutter;
    for (const child of inertedSiblings.splice(0)) (child as HTMLElement).inert = false;
  };

  const sizeOf = (element: Element): Size => {
    const { width, height } = element.getBoundingClientRect();
    return { width, height };
  };

  /** Animates the panel box between two sizes; resolves immediately under reduced motion. */
  const resize = (from: Size, to: Size): Promise<void> => {
    animation?.cancel();
    if (reducedMotion.matches) return Promise.resolve();
    panel.dataset.animating = '';
    const run = panel.animate(
      [
        { width: `${from.width}px`, height: `${from.height}px` },
        { width: `${to.width}px`, height: `${to.height}px` },
      ],
      {
        duration: readDuration(root, '--duration-base'),
        easing: getComputedStyle(root).getPropertyValue('--ease-out').trim() || 'ease-out',
      },
    );
    animation = run;
    const done = (): void => {
      if (animation === run) delete panel.dataset.animating;
    };
    return run.finished.then(done, done);
  };

  const open = (): void => {
    if (isOpen) return;
    isOpen = true;
    root.hidden = false;
    root.inert = false;
    setExpanded(true);
    lockPage();
    void resize(sizeOf(pill), sizeOf(panel));
    (panel.querySelector<HTMLElement>('nav a[href]') ?? closeButton).focus({ preventScroll: true });
  };

  const close = (restoreFocus = true): void => {
    if (!isOpen) return;
    isOpen = false;
    setExpanded(false);
    unlockPage();
    if (restoreFocus) toggles[0]?.focus();
    void resize(sizeOf(panel), sizeOf(pill)).then(() => {
      if (isOpen) return;
      root.hidden = true;
      root.inert = true;
    });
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
    const target = event.target as Node;
    if (!panel.contains(target)) close();
    else if ((target as Element).closest('a[href]')) close(false);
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
