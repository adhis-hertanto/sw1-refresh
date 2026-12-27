/**
 * Loop carousel island: an endless [data-carousel][data-loop] track (Carousel's `loop` prop).
 *
 * - Drag with mouse, pen or finger, scroll sideways on a trackpad, or use ArrowLeft / ArrowRight with
 *   the track focused. There is no first or last item: items that leave on one side come back on the
 *   other. The set is repeated (aria-hidden copies) until it is wider than the screen.
 * - The row never rests between items: let go anywhere and it glides on a little, then locks the
 *   nearest item to the track's start edge (at once under reduced motion).
 * - Inside a CircleCursor, a click on its left or right half steps one item (`cursor:prev` / `cursor:next`).
 * - Vertical swipes still scroll the page. Without JavaScript the track is a plain scrolling row.
 */
import { gsap } from 'gsap';

const DRAG_THRESHOLD = 5;
/** How far ahead a flick is projected before picking the item to lock (ms of its speed). */
const GLIDE = 200;
/** A pointer that has rested this long before release has no speed left (ms). */
const REST = 80;
const LOCK_DURATION = 0.8;
const WHEEL_IDLE = 140;

const mod = (value: number, divisor: number): number => ((value % divisor) + divisor) % divisor;

function setUp(track: HTMLElement): void {
  if (track.dataset.loopReady) return;
  const originals = Array.from(track.children).filter((el) => el instanceof HTMLElement);
  if (originals.length < 2) return;
  track.dataset.loopReady = 'true';
  track.setAttribute('data-loop-live', '');
  track.scrollLeft = 0;

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const state = { x: 0 };
  let items = [...originals];
  let pitch = 1;
  /** The item position the row is locked to, or on its way to (in items, any whole number). */
  let slot = 0;
  let drag: { id: number; startX: number; from: number; moved: boolean } | null = null;
  let last = { x: 0, time: 0, speed: 0 };
  let wheelTimer = 0;
  /** The last press was a drag, so the click that ends it is not a step. */
  let dragged = false;

  const render = (): void => {
    const total = pitch * items.length;
    items.forEach((item, index) => {
      const place = index * pitch;
      // Kept within one item left of the track up to the end of the row.
      const shown = mod(place + state.x + pitch, total) - pitch;
      item.style.transform = `translate3d(${(shown - place).toFixed(2)}px, 0, 0)`;
    });
  };

  const lock = (target: number): void => {
    slot = target;
    gsap.killTweensOf(state);
    gsap.to(state, {
      x: -slot * pitch,
      duration: reduced.matches ? 0 : LOCK_DURATION,
      ease: 'power3.out',
      onUpdate: render,
    });
  };
  const lockNearest = (speed = 0): void => lock(Math.round(-(state.x + speed * GLIDE) / pitch));

  const measure = (): void => {
    const [first] = items;
    if (!first || !track.clientWidth) return;
    pitch = first.getBoundingClientRect().width + (parseFloat(getComputedStyle(track).columnGap) || 0);
    while (items.length * pitch < track.clientWidth + pitch) {
      const copies = originals.map((item) => {
        const copy = item.cloneNode(true) as HTMLElement;
        copy.setAttribute('aria-hidden', 'true');
        // Made after the page has started revealing, a copy must not inherit a hidden state: it is just there.
        for (const part of [copy, ...copy.querySelectorAll('[data-appear]')]) {
          part.removeAttribute('data-appear');
          part.classList.remove('is-appearing');
        }
        return copy;
      });
      track.append(...copies);
      items = [...items, ...copies];
    }
    if (drag?.moved) return;
    gsap.killTweensOf(state);
    state.x = -slot * pitch;
    render();
  };

  track.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || drag) return;
    gsap.killTweensOf(state);
    dragged = false;
    drag = { id: event.pointerId, startX: event.clientX, from: state.x, moved: false };
    last = { x: event.clientX, time: event.timeStamp, speed: 0 };
  });
  track.addEventListener('pointermove', (event) => {
    if (!drag || event.pointerId !== drag.id) return;
    const dx = event.clientX - drag.startX;
    if (!drag.moved) {
      if (Math.abs(dx) <= DRAG_THRESHOLD) return;
      drag.moved = true;
      track.setAttribute('data-dragging', '');
      track.setPointerCapture(event.pointerId);
    }
    const elapsed = event.timeStamp - last.time;
    if (elapsed > 0) {
      const speed = (event.clientX - last.x) / elapsed;
      last = { x: event.clientX, time: event.timeStamp, speed: last.speed * 0.4 + speed * 0.6 };
    }
    state.x = drag.from + dx;
    render();
  });
  const release = (event: PointerEvent): void => {
    if (!drag || event.pointerId !== drag.id) return;
    const { moved } = drag;
    drag = null;
    track.removeAttribute('data-dragging');
    // Also after a press without a drag: it may have stopped the row between two items.
    if (moved) lockNearest(event.timeStamp - last.time < REST ? last.speed : 0);
    else lock(slot);
    dragged = moved;
  };
  track.addEventListener('pointerup', release);
  track.addEventListener('pointercancel', release);
  track.addEventListener('click', (event) => {
    if (dragged) event.stopPropagation();
  });
  const region = track.closest('[data-circle-cursor]');
  region?.addEventListener('cursor:prev', () => lock(slot - 1));
  region?.addEventListener('cursor:next', () => lock(slot + 1));
  track.addEventListener('dragstart', (event) => event.preventDefault());

  track.addEventListener(
    'wheel',
    (event) => {
      if (event.ctrlKey || Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
      event.preventDefault();
      gsap.killTweensOf(state);
      state.x -= event.deltaX * (event.deltaMode === 1 ? 16 : 1);
      slot = Math.round(-state.x / pitch);
      render();
      window.clearTimeout(wheelTimer);
      wheelTimer = window.setTimeout(() => {
        if (!drag) lockNearest();
      }, WHEEL_IDLE);
    },
    { passive: false },
  );

  track.addEventListener('keydown', (event) => {
    if (event.target !== track || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === 'ArrowLeft') lock(slot - 1);
    else if (event.key === 'ArrowRight') lock(slot + 1);
    else return;
    event.preventDefault();
  });

  new ResizeObserver(measure).observe(track);
  measure();
}

export function initLoopCarousels(): void {
  document.querySelectorAll<HTMLElement>('[data-carousel][data-loop]').forEach(setUp);
}
