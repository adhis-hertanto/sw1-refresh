/**
 * Scroll hover island: on touch screens, which have no hover, the card in the middle of the screen takes the
 * hover look instead (`data-active`), one at a time as the row moves.
 *
 * A row only counts while its middle is between TOP and BOTTOM of the screen height, so the first card fills once
 * it is in place, and the last one lets go as the row leaves. Works with rows moved by page scrolling
 * (islands/who-track.ts) and by hand. Screens with a mouse keep the real hover.
 *
 * Markup: [data-scroll-hover] around the [data-scroll-hover-card] elements. Idempotent.
 */

const TOP = 0.15;
const BOTTOM = 0.75;

function setUp(row: HTMLElement): void {
  if (row.dataset.scrollHoverReady) return;
  row.dataset.scrollHoverReady = 'true';
  const cards = Array.from(row.querySelectorAll<HTMLElement>('[data-scroll-hover-card]'));
  const touch = window.matchMedia('(hover: none)');
  let queued = 0;

  const update = (): void => {
    queued = 0;
    const box = row.getBoundingClientRect();
    const middle = (box.top + box.height / 2) / window.innerHeight;
    let active: HTMLElement | undefined;
    if (touch.matches && middle > TOP && middle < BOTTOM) {
      let nearest = Infinity;
      for (const card of cards) {
        const { left, width } = card.getBoundingClientRect();
        const distance = Math.abs(left + width / 2 - window.innerWidth / 2);
        if (distance < nearest) {
          nearest = distance;
          active = card;
        }
      }
    }
    for (const card of cards) card.toggleAttribute('data-active', card === active);
  };
  // Two frames: the row moves on the first one, whichever island hears the scroll first.
  const queue = (): void => {
    if (!queued) queued = requestAnimationFrame(() => requestAnimationFrame(update));
  };

  // Capture: also hears a row that is scrolled sideways by hand.
  document.addEventListener('scroll', queue, { passive: true, capture: true });
  window.addEventListener('resize', queue);
  touch.addEventListener('change', queue);
  queue();
}

export function initScrollHover(): void {
  document.querySelectorAll<HTMLElement>('[data-scroll-hover]').forEach(setUp);
}
