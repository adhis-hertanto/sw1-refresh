/**
 * Site header island: the header's two looks and its mega menus (see components/layout/Header.astro).
 *
 * Scrolling
 * - At the top of the page the header has no flags and shows in the page's own tone.
 * - Scrolling down sets `data-away` (it slides up out of view); scrolling up sets `data-solid` (white glass
 *   ground, black text) and brings it back. Focus landing in a hidden header brings it back too.
 *
 * Mega menus: [data-mega-item] holding a [data-mega-toggle] button and its [data-mega-panel]
 * - A mouse opens one by resting on the item and closes it by leaving the header or moving on to another
 *   link; short delays forgive a passing pointer. Touch, keyboard and click use the toggle button.
 * - Esc closes and returns focus to the toggle; so do focus leaving the item, scrolling down, a click
 *   outside and leaving the page.
 * - Pointing at or focusing a [data-mega-row] opens the photo at the same index over the last one.
 * - The panels lose their `hidden` attribute when the header is first used, which starts their photos loading.
 */

const TOP = 4;
/** Scrolling less than this in one direction changes nothing (px). */
const TOLERANCE = 6;
const OPEN_DELAY = 80;
const SWITCH_DELAY = 120;
const CLOSE_DELAY = 220;

function setUp(header: HTMLElement): void {
  if (header.dataset.headerReady) return;
  header.dataset.headerReady = 'true';

  const items = Array.from(header.querySelectorAll<HTMLElement>('[data-mega-item]')).flatMap((el) => {
    const toggle = el.querySelector<HTMLButtonElement>('[data-mega-toggle]');
    const panel = el.querySelector<HTMLElement>('[data-mega-panel]');
    return toggle && panel ? [{ el, toggle, panel }] : [];
  });
  type Item = (typeof items)[number];
  const itemAt = (target: EventTarget | null): Item | null =>
    items.find(({ el }) => target instanceof Node && el.contains(target)) ?? null;

  /* ---- mega menus ---- */

  let open: Item | null = null;
  let timer = 0;

  const warm = (): void => items.forEach(({ panel }) => panel.removeAttribute('hidden'));

  const show = (item: Item | null): void => {
    window.clearTimeout(timer);
    if (item === open) return;
    if (item) {
      warm();
      void item.panel.offsetWidth; // so a panel that was just unhidden still animates
    }
    open = item;
    for (const each of items) {
      each.panel.toggleAttribute('data-open', each === item);
      each.toggle.setAttribute('aria-expanded', String(each === item));
    }
    header.removeAttribute('data-instant');
    header.toggleAttribute('data-open', item !== null);
  };
  const plan = (item: Item | null, delay: number): void => {
    window.clearTimeout(timer);
    if (item !== open) timer = window.setTimeout(() => show(item), delay);
  };
  const closeNow = (): void => {
    if (!open) return;
    show(null);
    header.setAttribute('data-instant', '');
  };

  header.addEventListener('pointerover', (event) => {
    if (event.pointerType !== 'mouse') return;
    warm();
    const item = itemAt(event.target);
    if (item) plan(item, open ? SWITCH_DELAY : OPEN_DELAY);
    else if (event.target instanceof Element && event.target.closest('a')) plan(null, SWITCH_DELAY);
    else plan(open, 0);
  });
  header.addEventListener('pointerleave', (event) => {
    if (event.pointerType === 'mouse') plan(null, CLOSE_DELAY);
  });

  items.forEach((item) => {
    item.toggle.addEventListener('click', (event) => {
      // A mouse has already opened it by getting here, so its click never closes it again.
      const mouse = event.detail > 0 && (event as PointerEvent).pointerType === 'mouse';
      show(open === item && !mouse ? null : item);
    });
    item.el.addEventListener('focusout', (event) => {
      if (open === item && event.relatedTarget instanceof Node && !item.el.contains(event.relatedTarget))
        show(null);
    });

    const photos = Array.from(item.panel.querySelectorAll<HTMLElement>('[data-mega-photo]'));
    let shown = 0;
    let top = 1;
    item.panel.querySelectorAll<HTMLElement>('[data-mega-row]').forEach((row, index) => {
      const reveal = (): void => {
        const photo = photos[index];
        if (!photo || index === shown) return;
        shown = index;
        photo.style.zIndex = String(++top);
        photo.removeAttribute('data-mega-reveal');
        void photo.offsetWidth; // restarts the animation if it was still running
        photo.setAttribute('data-mega-reveal', '');
      };
      row.addEventListener('pointerenter', reveal);
      row.addEventListener('focus', reveal);
    });
  });

  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || !open) return;
    const { el, toggle } = open;
    if (el.contains(document.activeElement)) toggle.focus();
    show(null);
  });
  document.addEventListener('pointerdown', (event) => {
    if (open && !(event.target instanceof Node && header.contains(event.target))) show(null);
  });
  window.addEventListener('pageswap', closeNow);
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) closeNow();
  });

  /* ---- scrolling ---- */

  let turn = window.scrollY;
  const set = (look: 'top' | 'solid' | 'away'): void => {
    header.toggleAttribute('data-solid', look === 'solid');
    header.toggleAttribute('data-away', look === 'away');
  };
  const onScroll = (): void => {
    const y = window.scrollY;
    if (y <= TOP) {
      turn = y;
      set('top');
    } else if (y > turn + TOLERANCE) {
      turn = y;
      show(null);
      set('away');
    } else if (y < turn - TOLERANCE) {
      turn = y;
      set('solid');
    }
  };
  header.addEventListener('focusin', () => {
    warm();
    if (header.hasAttribute('data-away')) set('solid');
  });
  window.addEventListener('scroll', onScroll, { passive: true });
  if (window.scrollY > TOP) set('away');
}

export function initSiteHeader(): void {
  document.querySelectorAll<HTMLElement>('[data-header]').forEach(setUp);
}
