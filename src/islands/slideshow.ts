/**
 * Slideshow island: behaviour for [data-slideshow] roots (a one-at-a-time slideshow of Slide items).
 *
 * Markup inside the root:
 *   [data-slide]                    each item; the active one carries `data-active`, the rest are aria-hidden
 *   [data-slideshow-prev] / [data-slideshow-next]   buttons; both wrap around
 *   [data-counter-current]          shows the active position, zero-padded ("01"); the total is static markup
 *   [data-slideshow-swipe]          optional: a horizontal swipe (touch or pen) steps next/previous
 *
 * A new slide's content is revealed like content that scrolls into view (islands/appear.ts).
 * Idempotent.
 */

import { replayAppear } from './appear';

const SWIPE_DISTANCE = 40;

const pad = (n: number): string => String(n).padStart(2, '0');

function setUpSlideshow(root: HTMLElement): void {
  if (root.dataset.slideshowReady) return;
  root.dataset.slideshowReady = 'true';

  const slides = Array.from(root.querySelectorAll<HTMLElement>('[data-slide]'));
  const counter = root.querySelector<HTMLElement>('[data-counter-current]');
  let index = Math.max(
    0,
    slides.findIndex((slide) => slide.hasAttribute('data-active')),
  );

  const show = (target: number): void => {
    index = (target + slides.length) % slides.length;
    slides.forEach((slide, i) => {
      slide.toggleAttribute('data-active', i === index);
      slide.setAttribute('aria-hidden', String(i !== index));
    });
    if (counter) counter.textContent = pad(index + 1);
    const shown = slides[index];
    if (shown) replayAppear([shown]);
  };

  root
    .querySelectorAll<HTMLElement>('[data-slideshow-prev]')
    .forEach((button) => button.addEventListener('click', () => show(index - 1)));
  root
    .querySelectorAll<HTMLElement>('[data-slideshow-next]')
    .forEach((button) => button.addEventListener('click', () => show(index + 1)));

  root.querySelectorAll<HTMLElement>('[data-slideshow-swipe]').forEach((area) => {
    let start: { x: number; y: number } | null = null;
    area.addEventListener('pointerdown', (event) => {
      start = event.pointerType === 'mouse' ? null : { x: event.clientX, y: event.clientY };
    });
    area.addEventListener('pointerup', (event) => {
      if (!start) return;
      const dx = event.clientX - start.x;
      const dy = event.clientY - start.y;
      start = null;
      if (Math.abs(dx) >= SWIPE_DISTANCE && Math.abs(dx) > Math.abs(dy)) show(index + (dx < 0 ? 1 : -1));
    });
    area.addEventListener('pointercancel', () => {
      start = null;
    });
  });
}

export function initSlideshows(): void {
  document.querySelectorAll<HTMLElement>('[data-slideshow]').forEach(setUpSlideshow);
}
