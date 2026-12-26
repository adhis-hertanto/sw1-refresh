/**
 * Circle cursor island: the clicks of [data-circle-cursor] regions (see components/ui/CircleCursor.astro).
 * The circle itself is the site cursor's (islands/site-cursor.ts).
 *
 * A mouse click on the region steps the Carousel named by data-cursor-for; otherwise it dispatches
 * `cursor:prev` / `cursor:next` (detail { side }) on the region. [data-cursor-drag] regions take no
 * clicks. Touch and keyboard never use it.
 */
import { getCarousel, stepCarousel } from './drag-carousel';
import { hoverDevice, isInteractive, sideAt } from './site-cursor';

function setUpRegion(region: HTMLElement): void {
  if (region.dataset.circleCursorReady) return;
  region.dataset.circleCursorReady = 'true';
  if (region.hasAttribute('data-cursor-drag')) return;

  region.addEventListener('click', (event) => {
    // detail 0 = keyboard-initiated; touch and non-hover devices have their own controls.
    if (event.detail === 0 || !hoverDevice.matches || isInteractive(region, event.target)) return;
    const side = sideAt(region, event.clientX);
    const carousel = region.dataset.cursorFor ? getCarousel(region.dataset.cursorFor) : null;
    if (carousel) {
      stepCarousel(carousel, side === 'prev' ? -1 : 1);
      return;
    }
    region.dispatchEvent(new CustomEvent(`cursor:${side}`, { detail: { side }, bubbles: true }));
  });
}

export function initCircleCursors(): void {
  document.querySelectorAll<HTMLElement>('[data-circle-cursor]').forEach(setUpRegion);
}
