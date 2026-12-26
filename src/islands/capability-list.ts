/**
 * Capability list island: keeps the active capability in step with the scroll position (see
 * components/sections/CapabilityList.astro).
 *
 * The active row is the last row whose top edge has reached the middle of the viewport. Until the
 * first row gets there, nothing is active and the photo frame stays hidden, so the photo only
 * appears once the list is in reading position. The row and the photo at the same index get a
 * `data-active` attribute, and the frame gets one while any row is active; the markup's classes do
 * the rest (black name, plus button). A new photo is stacked on top of the others and gets
 * `data-cap-reveal` while it wipes in from the bottom.
 *
 * A mouse moving over a row makes that row active instead, until it leaves the list or the page
 * scrolls; a move made while the page is still easing counts once it stops (rows sliding under a still pointer do not count as hovering). Without JS the first row and its photo show. Reading and writing
 * attributes only, so it runs under reduced motion too (the wipe is switched off by global.css).
 *
 * Markup contract: [data-capability-list] holding [data-cap-row] and [data-cap-image], in the same
 * order, and one [data-cap-frame] around the photos. Idempotent.
 */

const ACTIVE_LINE = 0.5;
/** Pointer moves this soon after a scroll event are ignored, so hover and scroll never fight. */
const SCROLL_SETTLE_MS = 120;
/** Scrolling less than this (px) keeps the hovered row: the last trickle of an eased scroll. */
const HOVER_SLACK = 6;

function setUpList(root: HTMLElement): void {
  if (root.dataset.listReady) return;
  const rows = Array.from(root.querySelectorAll<HTMLElement>('[data-cap-row]'));
  const images = Array.from(root.querySelectorAll<HTMLElement>('[data-cap-image]'));
  const frameEl = root.querySelector<HTMLElement>('[data-cap-frame]');
  if (rows.length === 0) return;
  root.dataset.listReady = 'true';

  let active = 0;
  let hovered = -1;
  let hoveredAtY = 0;
  let top = 1;
  let lastScroll = -Infinity;
  let settleTimer = 0;
  let movedAt: { x: number; y: number } | null = null;
  let frame = 0;

  const show = (index: number): void => {
    const image = images[index];
    if (image) {
      image.style.zIndex = String(++top);
      // Coming from nothing, the frame itself wipes in, so the photo inside it just switches.
      image.removeAttribute('data-cap-reveal');
      if (active >= 0) {
        void image.offsetWidth; // restarts the animation if it was still running
        image.setAttribute('data-cap-reveal', '');
      }
    }
    active = index;
    rows.forEach((row, i) => row.toggleAttribute('data-active', i === index));
    images.forEach((image, i) => image.toggleAttribute('data-active', i === index));
    frameEl?.toggleAttribute('data-active', index >= 0);
  };

  const update = (): void => {
    frame = 0;
    const line = window.innerHeight * ACTIVE_LINE;
    let next = hovered;
    if (next < 0) {
      rows.forEach((row, i) => {
        if (row.getBoundingClientRect().top <= line) next = i;
      });
    }
    if (next !== active) show(next);
  };

  const queue = (): void => {
    if (!frame) frame = requestAnimationFrame(update);
  };

  images.forEach((image) =>
    image.addEventListener('animationend', (event) => {
      if (event.target === image) image.removeAttribute('data-cap-reveal');
    }),
  );

  const hover = (index: number): void => {
    if (index === hovered) return;
    hovered = index;
    hoveredAtY = window.scrollY;
    queue();
  };
  rows.forEach((row, index) => {
    row.addEventListener('pointermove', (event) => {
      if (event.pointerType === 'touch' || (event.movementX === 0 && event.movementY === 0)) return;
      if (performance.now() - lastScroll < SCROLL_SETTLE_MS) {
        movedAt = { x: event.clientX, y: event.clientY };
        return;
      }
      hover(index);
    });
  });
  rows[0]?.parentElement?.addEventListener('pointerleave', () => {
    movedAt = null;
    hover(-1);
  });

  const settle = (): void => {
    if (!movedAt) return;
    const under = document.elementFromPoint(movedAt.x, movedAt.y)?.closest('[data-cap-row]');
    movedAt = null;
    hover(rows.findIndex((row) => row === under));
  };

  window.addEventListener(
    'scroll',
    () => {
      lastScroll = performance.now();
      if (Math.abs(window.scrollY - hoveredAtY) > HOVER_SLACK) hovered = -1;
      window.clearTimeout(settleTimer);
      settleTimer = window.setTimeout(settle, SCROLL_SETTLE_MS);
      queue();
    },
    { passive: true },
  );
  window.addEventListener('resize', queue);
  update();
}

export function initCapabilityList(): void {
  for (const root of document.querySelectorAll<HTMLElement>('[data-capability-list]')) setUpList(root);
}
