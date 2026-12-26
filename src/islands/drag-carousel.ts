/**
 * Carousel island: behaviour for [data-carousel] tracks (see components/ui/Carousel.astro),
 * except endless ones ([data-loop], islands/loop-carousel.ts).
 *
 * - Mouse/pen: drag scrolls 1:1 after a 5px threshold; the click that ends a drag is swallowed,
 *   and that suppression is reset on every pointerdown. Touch uses native scrolling + scroll-snap.
 * - Keyboard (track focused): ArrowLeft/ArrowRight step one item, Home/End jump to the ends.
 * - [data-carousel-prev="<id>"] / [data-carousel-next="<id>"] step one item and are disabled at the ends.
 * - [data-carousel-counter="<id>"] > [data-counter-current] shows the first fully visible item (1-based).
 * - Dispatches `carousel:change` on the track: detail { index, count, atStart, atEnd }.
 * - Smooth scrolling is instant under prefers-reduced-motion.
 */

const DRAG_THRESHOLD = 5;

export interface CarouselChange {
  index: number;
  count: number;
  atStart: boolean;
  atEnd: boolean;
}

const lastState = new WeakMap<HTMLElement, CarouselChange>();
let delegated = false;

const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const getItems = (track: HTMLElement): HTMLElement[] =>
  Array.from(track.children).filter(
    (el): el is HTMLElement => el instanceof HTMLElement && el.offsetWidth > 0,
  );

const maxScroll = (track: HTMLElement) => Math.max(0, track.scrollWidth - track.clientWidth);

/** The scrollLeft value that puts `item` at the track's start edge (respecting scroll-padding). */
function startOf(track: HTMLElement, item: HTMLElement): number {
  const padding = parseFloat(getComputedStyle(track).scrollPaddingLeft) || 0;
  const offset = item.getBoundingClientRect().left - track.getBoundingClientRect().left;
  return offset + track.scrollLeft - padding;
}

/** Finds a carousel track by id. */
export function getCarousel(id: string): HTMLElement | null {
  const el = document.getElementById(id);
  return el?.hasAttribute('data-carousel') ? el : null;
}

/** Scrolls the carousel by one item: dir -1 = previous, 1 = next. */
export function stepCarousel(track: HTMLElement, dir: -1 | 1): void {
  const left = track.scrollLeft;
  const starts = getItems(track).map((item) => startOf(track, item));
  const target =
    dir > 0
      ? (starts.find((start) => start > left + 1) ?? maxScroll(track))
      : (starts.reverse().find((start) => start < left - 1) ?? 0);
  track.scrollTo({
    left: Math.min(Math.max(0, target), maxScroll(track)),
    behavior: prefersReducedMotion() ? 'auto' : 'smooth',
  });
}

function scrollToEdge(track: HTMLElement, edge: 'start' | 'end'): void {
  track.scrollTo({
    left: edge === 'start' ? 0 : maxScroll(track),
    behavior: prefersReducedMotion() ? 'auto' : 'smooth',
  });
}

function controls(track: HTMLElement, attribute: string): HTMLElement[] {
  if (!track.id) return [];
  return Array.from(document.querySelectorAll<HTMLElement>(`[${attribute}="${CSS.escape(track.id)}"]`));
}

function setDisabled(control: HTMLElement, disabled: boolean, track: HTMLElement): void {
  if (disabled) {
    control.setAttribute('aria-disabled', 'true');
    if (control instanceof HTMLButtonElement) {
      if (document.activeElement === control) track.focus({ preventScroll: true });
      control.disabled = true;
    }
  } else {
    control.removeAttribute('aria-disabled');
    if (control instanceof HTMLButtonElement) control.disabled = false;
  }
}

function update(track: HTMLElement): void {
  const items = getItems(track);
  const left = track.scrollLeft;
  const max = maxScroll(track);
  const found = items.findIndex((item) => startOf(track, item) >= left - 1);
  const state: CarouselChange = {
    index: found === -1 ? Math.max(0, items.length - 1) : found,
    count: items.length,
    atStart: left <= 1,
    atEnd: left >= max - 1,
  };

  const previous = lastState.get(track);
  if (
    previous &&
    previous.index === state.index &&
    previous.count === state.count &&
    previous.atStart === state.atStart &&
    previous.atEnd === state.atEnd
  ) {
    return;
  }
  lastState.set(track, state);

  controls(track, 'data-carousel-prev').forEach((c) => setDisabled(c, state.atStart, track));
  controls(track, 'data-carousel-next').forEach((c) => setDisabled(c, state.atEnd, track));
  const label = String(state.index + 1).padStart(2, '0');
  controls(track, 'data-carousel-counter').forEach((counter) => {
    const current = counter.querySelector('[data-counter-current]');
    if (current) current.textContent = label;
  });
  track.dispatchEvent(new CustomEvent<CarouselChange>('carousel:change', { detail: state, bubbles: true }));
}

function setUpDrag(track: HTMLElement): void {
  let drag: { pointerId: number; x: number; left: number; moved: boolean } | null = null;
  let suppressClick = false;

  track.addEventListener('pointerdown', (event) => {
    suppressClick = false;
    if (event.pointerType === 'touch' || event.button !== 0 || maxScroll(track) === 0) return;
    drag = { pointerId: event.pointerId, x: event.clientX, left: track.scrollLeft, moved: false };
  });

  track.addEventListener('pointermove', (event) => {
    if (!drag || event.pointerId !== drag.pointerId) return;
    const dx = event.clientX - drag.x;
    if (!drag.moved) {
      if (Math.abs(dx) <= DRAG_THRESHOLD) return;
      drag.moved = true;
      track.setAttribute('data-dragging', '');
      track.setPointerCapture(event.pointerId);
    }
    track.scrollLeft = drag.left - dx;
  });

  const endDrag = (event: PointerEvent) => {
    if (!drag || event.pointerId !== drag.pointerId) return;
    if (drag.moved) {
      suppressClick = true;
      track.removeAttribute('data-dragging');
      if (track.hasPointerCapture(event.pointerId)) track.releasePointerCapture(event.pointerId);
    }
    drag = null;
  };
  track.addEventListener('pointerup', endDrag);
  track.addEventListener('pointercancel', endDrag);

  // Capture phase: swallow the click that ends a drag before it reaches links or other handlers.
  track.addEventListener(
    'click',
    (event) => {
      if (!suppressClick) return;
      suppressClick = false;
      event.preventDefault();
      event.stopPropagation();
    },
    true,
  );

  // Stops the browser's native image/link drag ghost from hijacking a mouse drag.
  track.addEventListener('dragstart', (event) => event.preventDefault());
}

function setUpKeyboard(track: HTMLElement): void {
  track.addEventListener('keydown', (event) => {
    if (event.target !== track || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === 'ArrowLeft') stepCarousel(track, -1);
    else if (event.key === 'ArrowRight') stepCarousel(track, 1);
    else if (event.key === 'Home') scrollToEdge(track, 'start');
    else if (event.key === 'End') scrollToEdge(track, 'end');
    else return;
    event.preventDefault();
  });
}

function setUpTrack(track: HTMLElement): void {
  if (track.dataset.carouselReady) return;
  track.dataset.carouselReady = 'true';

  setUpDrag(track);
  setUpKeyboard(track);

  let frame = 0;
  const schedule = () => {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      update(track);
    });
  };
  track.addEventListener('scroll', schedule, { passive: true });
  const observer = new ResizeObserver(schedule);
  observer.observe(track);
  getItems(track).forEach((item) => observer.observe(item));
  update(track);
}

export function initCarousels(): void {
  document.querySelectorAll<HTMLElement>('[data-carousel]:not([data-loop])').forEach(setUpTrack);
  if (delegated) return;
  delegated = true;

  document.addEventListener('click', (event) => {
    if (!(event.target instanceof Element)) return;
    const control = event.target.closest<HTMLElement>('[data-carousel-prev], [data-carousel-next]');
    if (!control || control.getAttribute('aria-disabled') === 'true') return;
    const prev = control.dataset.carouselPrev;
    const id = prev ?? control.dataset.carouselNext;
    const track = id ? getCarousel(id) : null;
    if (track) stepCarousel(track, prev === undefined ? 1 : -1);
  });
}
