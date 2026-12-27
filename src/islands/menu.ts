/**
 * Menu island: opens and closes the panel the header's Menu button (below 1024px) opens.
 *
 * - The Menu button (`[data-menu-toggle]`) opens; the close button, Esc or a click on a link or on the overlay closes.
 *   Resizing to desktop width closes it at once.
 * - Focus moves to the first link on open and returns to the Menu button on close; Tab is
 *   trapped inside the panel and the rest of the page is made inert while open.
 * - Page scroll is locked while open (the panel scrolls inside itself).
 * - The panel is uncovered from the top down while its rows rise in one after the other and the overlay
 *   (`[data-menu-scrim]`) fades in, and the two lines
 *   of the button's icon cross (`data-open` on the root); closing runs back up. Reduced motion skips it. Leaving the page (a link in the panel, or
 *   restoring the page from the back/forward cache) always leaves it closed.
 *
 * Markup contract: `[data-menu]` root (id referenced by the toggle's aria-controls) containing
 * `[data-menu-panel]`, `[data-menu-close]` and `[data-menu-row]` on whatever rises in turn.
 */

const FOCUSABLE = 'a[href], button:not([disabled]), summary';
/** Links in a closed group cannot take focus. */
const FOLDED = 'details:not([open]) > [data-accordion-panel] *';

const ROW_STEP = 60;
const ROW_DELAY = 200;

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
  const scrim = root.querySelector<HTMLElement>('[data-menu-scrim]');
  const toggles = document.querySelectorAll<HTMLElement>(`[data-menu-toggle][aria-controls="${root.id}"]`);
  if (!panel || !closeButton || !toggles.length) return;

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const lockedStyles = { htmlOverflow: '', bodyOverflow: '', scrollbarGutter: '' };
  const desktop = window.matchMedia('(min-width: 1024px)');
  const inertedSiblings: Element[] = [];
  let isOpen = false;
  const rows = panel.querySelectorAll<HTMLElement>('[data-menu-row]');
  let animations: Animation[] = [];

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

  const stop = (): void => {
    for (const animation of animations) animation.cancel();
    animations = [];
  };

  /** Uncovers the panel from the top down, or covers it again from where it is; at once under reduced motion. */
  const slide = (show: boolean): Promise<void> => {
    const style = getComputedStyle(root);
    const moving = animations.length > 0;
    const clip = moving ? getComputedStyle(panel).clipPath : 'none';
    const from = clip !== 'none' ? clip : show ? 'inset(0 0 100% 0)' : 'inset(0)';
    const dim = moving && scrim ? getComputedStyle(scrim).opacity : show ? '0' : '1';
    stop();
    // The browser has to see the icon's first state before it changes, or nothing crosses.
    if (show) void root.offsetWidth;
    root.toggleAttribute('data-open', show);
    if (reducedMotion.matches) return Promise.resolve();

    const timing: KeyframeAnimationOptions = {
      duration: readDuration(root, show ? '--duration-slow' : '--duration-base'),
      easing: style.getPropertyValue('--ease-mask').trim() || 'ease-in-out',
      fill: 'forwards',
    };
    const run = panel.animate({ clipPath: [from, show ? 'inset(0)' : 'inset(0 0 100% 0)'] }, timing);
    animations = [run];
    if (scrim) animations.push(scrim.animate({ opacity: [dim, show ? '1' : '0'] }, timing));
    if (show) {
      rows.forEach((row, index) => {
        animations.push(
          row.animate(
            { opacity: [0, 1], translate: ['0 2rem', '0 0'] },
            {
              duration: readDuration(root, '--duration-slow'),
              delay: ROW_DELAY + index * ROW_STEP,
              easing: style.getPropertyValue('--ease-out-expo').trim() || 'ease-out',
              fill: 'backwards',
            },
          ),
        );
      });
    }
    return run.finished.then(
      () => {
        if (animations[0] === run && show) run.cancel();
      },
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
    void slide(true);
    (panel.querySelector<HTMLElement>('nav a[href]') ?? closeButton).focus({ preventScroll: true });
  };

  const close = (restoreFocus = true, instant = false): void => {
    if (!isOpen) return;
    isOpen = false;
    // At once, so a tap while it closes reaches the Menu button underneath.
    root.inert = true;
    root.removeAttribute('data-open');
    setExpanded(false);
    unlockPage();
    if (restoreFocus) toggles[0]?.focus();
    const hide = (): void => {
      if (isOpen) return;
      root.hidden = true;
      stop();
    };
    if (instant) {
      stop();
      hide();
    } else {
      void slide(false).then(hide);
    }
  };

  const trapFocus = (event: KeyboardEvent): void => {
    const items = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
      (item) => !item.matches(FOLDED),
    );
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
    const target = event.target as Element;
    if (target.closest('a[href]')) close(false);
    else if (!panel.contains(target)) close();
  });
  desktop.addEventListener('change', () => {
    if (desktop.matches) close(false, true);
  });
  // A link in the menu starts closing it as the page is left. Make sure the page the view transition
  // photographs (and the one the back button restores) is without the panel.
  const settle = (): void => {
    if (isOpen) close(false, true);
    else if (!root.hidden) {
      stop();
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
