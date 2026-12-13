/**
 * Circle cursor island: behaviour for [data-circle-cursor] regions (see components/ui/CircleCursor.astro).
 *
 * - Mouse/pen with hover only: the circle follows the pointer and reads "Prev" over the left half of
 *   the region, "Next" over the right half. It is hidden while dragging, over interactive
 *   elements and [data-cursor-ignore] areas, and when the pointer leaves the region.
 * - A click on the region steps the Carousel named by data-cursor-for; otherwise it dispatches
 *   `cursor:prev` / `cursor:next` (detail { side }) on the region.
 * - A [data-cursor-drag] region keeps its "Drag" label and takes no clicks.
 * - Touch and keyboard never use it.
 */
import { getCarousel, stepCarousel } from './drag-carousel';

type Side = 'prev' | 'next';

const DRAG_THRESHOLD = 5;
const INTERACTIVE = 'a[href], button, input, textarea, select, label, [data-cursor-ignore]';
const LABELS: Record<Side, string> = { prev: 'Prev', next: 'Next' };

const hoverDevice = window.matchMedia('(hover: hover) and (pointer: fine)');

const sideAt = (region: HTMLElement, clientX: number): Side => {
  const rect = region.getBoundingClientRect();
  return clientX - rect.left < rect.width / 2 ? 'prev' : 'next';
};

const isInteractive = (region: HTMLElement, target: EventTarget | null): boolean => {
  if (!(target instanceof Element)) return false;
  const hit = target.closest(INTERACTIVE);
  return hit !== null && region.contains(hit);
};

function setUpRegion(region: HTMLElement): void {
  if (region.dataset.circleCursorReady) return;
  region.dataset.circleCursorReady = 'true';

  const dot = region.querySelector<HTMLElement>(':scope > [data-circle-cursor-dot]');
  const label = dot?.querySelector<HTMLElement>('[data-circle-cursor-label]');
  if (!dot || !label) return;

  const dragOnly = region.hasAttribute('data-cursor-drag');
  let inside = false;
  let overInteractive = false;
  let dragging = false;
  let press: { x: number; y: number } | null = null;
  let side: Side = 'next';
  let last = { x: 0, y: 0 };

  const render = () => {
    const visible = inside && !overInteractive && !dragging && hoverDevice.matches;
    dot.toggleAttribute('data-visible', visible);
  };

  region.addEventListener('pointermove', (event) => {
    if (event.pointerType === 'touch' || !hoverDevice.matches) return;
    inside = true;
    overInteractive = isInteractive(region, event.target);
    last = { x: event.clientX, y: event.clientY };
    dot.style.transform = `translate3d(${event.clientX}px, ${event.clientY}px, 0)`;

    side = sideAt(region, event.clientX);
    if (!dragOnly && label.textContent !== LABELS[side]) label.textContent = LABELS[side];

    if (press && !dragging && Math.hypot(event.clientX - press.x, event.clientY - press.y) > DRAG_THRESHOLD) {
      dragging = true;
    }
    render();
  });

  region.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'touch') return;
    press = { x: event.clientX, y: event.clientY };
    dragging = false;
  });

  const release = () => {
    press = null;
    dragging = false;
    render();
  };
  region.addEventListener('pointerup', release);
  region.addEventListener('pointercancel', release);

  region.addEventListener('pointerleave', () => {
    inside = false;
    render();
  });

  // The page can scroll under a stationary pointer: hide once it is no longer over the region.
  window.addEventListener(
    'scroll',
    () => {
      if (!inside) return;
      const rect = region.getBoundingClientRect();
      inside = last.x >= rect.left && last.x <= rect.right && last.y >= rect.top && last.y <= rect.bottom;
      render();
    },
    { passive: true },
  );

  region.addEventListener('click', (event) => {
    // detail 0 = keyboard-initiated; touch and non-hover devices have their own controls.
    if (dragOnly || event.detail === 0 || !hoverDevice.matches || isInteractive(region, event.target)) return;
    const clicked = sideAt(region, event.clientX);
    const carousel = region.dataset.cursorFor ? getCarousel(region.dataset.cursorFor) : null;
    if (carousel) {
      stepCarousel(carousel, clicked === 'prev' ? -1 : 1);
      return;
    }
    region.dispatchEvent(new CustomEvent(`cursor:${clicked}`, { detail: { side: clicked }, bubbles: true }));
  });
}

export function initCircleCursors(): void {
  document.querySelectorAll<HTMLElement>('[data-circle-cursor]').forEach(setUpRegion);
}
