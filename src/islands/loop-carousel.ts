/**
 * Loop carousel island: an endless [data-carousel][data-loop] track (Carousel's `loop` prop).
 *
 * - Drag with mouse, pen or finger, scroll sideways on a trackpad, or use ArrowLeft / ArrowRight with
 *   the track focused. There is no first or last item: items that leave on one side come back on the
 *   other. The set is repeated (aria-hidden copies) until it is wider than the screen.
 * - The row drifts slowly to the left by itself while it is on screen, on every device. It waits while it is
 *   held and while it has the keyboard's focus. Not under reduced motion.
 * - A step or a drag lands on an item already moving at the drift's speed, so the row never stops.
 * - Let go after a drag, it glides on a little, then locks the next item in that direction to the track's start
 *   edge (at once under reduced motion); a drag that hardly moved the row goes back to where it was.
 * - Inside a CircleCursor, a click on its left or right half locks the next item on that side
 *   (`cursor:prev` / `cursor:next`). So do [data-carousel-prev="<id>"] / [data-carousel-next="<id>"] buttons.
 * - [data-loop-counter="<id>"] shows the number of the item at the start edge ("01"), and the thumb in
 *   [data-loop-progress="<id>"], one item's share wide, follows the row: what leaves the rail on the right comes
 *   back on the left (it holds two spans).
 * - Items may be links: one that gets the keyboard's focus moves to the start edge, and a drag is not a click.
 * - Vertical swipes still scroll the page. Without JavaScript the track is a plain scrolling row.
 */
import { gsap } from 'gsap';

const DRAG_THRESHOLD = 5;
/** How far ahead a flick is projected before picking the item to lock (ms of its speed). */
const GLIDE = 200;
/** A pointer that has rested this long before release has no speed left (ms). */
const REST = 80;
const LOCK_DURATION = 0.8;
const LOCK_EASE = gsap.parseEase('power3.out');
const WHEEL_IDLE = 140;
/** Drift: time for one item to pass (ms), rest before it starts, and time to reach full speed. */
const DRIFT_PER_ITEM = 12000;
const DRIFT_REST = 2000;
const DRIFT_START = 1200;
/** An item this close (in items) to the edge counts as there: a step goes to the one after it. */
const NEAR = 0.2;

const mod = (value: number, divisor: number): number => ((value % divisor) + divisor) % divisor;

function setUp(track: HTMLElement): void {
  if (track.dataset.loopReady) return;
  const originals = Array.from(track.children).filter((el) => el instanceof HTMLElement);
  if (originals.length < 2) return;
  track.dataset.loopReady = 'true';
  track.setAttribute('data-loop-live', '');
  track.scrollLeft = 0;

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const state = { x: 0, progress: 0 };
  let items = [...originals];
  let pitch = 1;
  /** How far left of its start edge (the page margin) an item goes before it comes back on the right. */
  let lead = 1;
  /** The item position the row is locked to, or on its way to (in items, any whole number). */
  let slot = 0;
  /** Drifting: the row is between items and `slot` does not apply. */
  let free = false;
  /** When the drift may start or go on (ms, performance.now()). */
  let driftFrom = 0;
  let drag: { id: number; startX: number; from: number; moved: boolean } | null = null;
  let last = { x: 0, time: 0, speed: 0 };
  let wheelTimer = 0;
  /** The last press was a drag, so the click that ends it is not a step. */
  let dragged = false;

  const hooks = (name: string): HTMLElement[] =>
    track.id ? Array.from(document.querySelectorAll<HTMLElement>(`[${name}="${CSS.escape(track.id)}"]`)) : [];
  const counters = hooks('data-loop-counter');
  const thumbs = hooks('data-loop-progress').flatMap((rail) => Array.from(rail.querySelectorAll('span')));
  const report = (): void => {
    const count = originals.length;
    const position = mod(-state.x / pitch, count);
    const label = String((Math.round(position) % count) + 1).padStart(2, '0');
    counters.forEach((counter) => {
      if (counter.textContent !== label) counter.textContent = label;
    });
    thumbs.forEach((thumb, index) => {
      thumb.style.width = `${100 / count}%`;
      thumb.style.transform = `translate3d(${((position - (index % 2) * count) * 100).toFixed(2)}%, 0, 0)`;
    });
  };

  const render = (): void => {
    const total = pitch * items.length;
    items.forEach((item, index) => {
      const place = index * pitch;
      const shown = mod(place + state.x + lead, total) - lead;
      item.style.transform = `translate3d(${(shown - place).toFixed(2)}px, 0, 0)`;
    });
    report();
  };

  /** The drift stands still. */
  const waits = (): boolean => reduced.matches || track.matches(':focus-visible, :has(:focus-visible)');

  const lock = (target: number): void => {
    slot = target;
    free = false;
    driftFrom = Infinity;
    gsap.killTweensOf(state);
    const from = state.x;
    const to = -slot * pitch;
    const duration = reduced.matches ? 0 : LOCK_DURATION;
    // The drift goes on underneath, so the row reaches the item at the drift's speed.
    const drifted = waits() ? 0 : (pitch / DRIFT_PER_ITEM) * duration * 1000;
    state.progress = 0;
    gsap.to(state, {
      progress: 1,
      duration,
      ease: 'none',
      onUpdate: () => {
        const { progress } = state;
        state.x = from + (to - from + drifted) * LOCK_EASE(progress) - drifted * progress;
        render();
      },
      onComplete: () => {
        driftFrom = performance.now() - DRIFT_START;
      },
    });
  };
  const lockNearest = (speed = 0): void => lock(Math.round(-(state.x + speed * GLIDE) / pitch));

  /** After a drag: the next item the way the row was dragged, further on after a flick. */
  const lockAfterDrag = (from: number, speed: number): void => {
    const position = -(state.x + speed * GLIDE) / pitch;
    const moved = position + from / pitch;
    if (Math.abs(moved) < NEAR / 2) lockNearest();
    else lock(moved > 0 ? Math.ceil(position - NEAR / 2) : Math.floor(position + NEAR / 2));
  };

  const step = (direction: 1 | -1): void => {
    const position = -state.x / pitch;
    if (!free) lock(slot + direction);
    else lock(direction > 0 ? Math.ceil(position + NEAR) : Math.floor(position - NEAR));
  };

  const drift = (_time: number, delta: number): void => {
    const now = performance.now();
    if (drag || waits()) {
      driftFrom = Math.max(driftFrom, now);
      return;
    }
    if (now < driftFrom) return;
    free = true;
    const speed = Math.min(1, (now - driftFrom) / DRIFT_START);
    state.x -= (pitch / DRIFT_PER_ITEM) * speed * Math.min(delta, 50);
    render();
  };

  const measure = (): void => {
    const [first] = items;
    if (!first || !track.clientWidth) return;
    const position = free ? -state.x / pitch : slot;
    const style = getComputedStyle(track);
    pitch = first.getBoundingClientRect().width + (parseFloat(style.columnGap) || 0);
    lead = pitch + (parseFloat(style.paddingLeft) || 0);
    while (items.length * pitch < track.clientWidth + lead) {
      const copies = originals.map((item) => {
        const copy = item.cloneNode(true) as HTMLElement;
        copy.setAttribute('aria-hidden', 'true');
        for (const link of [copy, ...copy.querySelectorAll('a')]) if (link.matches('a')) link.tabIndex = -1;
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
    if (!free) driftFrom = performance.now();
    state.x = -position * pitch;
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
    const { moved, from } = drag;
    drag = null;
    track.removeAttribute('data-dragging');
    if (moved) lockAfterDrag(from, event.timeStamp - last.time < REST ? last.speed : 0);
    // A press without a drag may have stopped the row on its way to an item.
    else if (!free) lock(slot);
    dragged = moved;
  };
  track.addEventListener('pointerup', release);
  track.addEventListener('pointercancel', release);
  track.addEventListener(
    'click',
    (event) => {
      // A click without a pointer (detail 0) comes from the keyboard.
      if (!dragged || event.detail === 0) return;
      event.preventDefault();
      event.stopPropagation();
    },
    { capture: true },
  );
  track.addEventListener('focusin', (event) => {
    if (
      !(event.target instanceof Element) ||
      event.target === track ||
      !event.target.matches(':focus-visible')
    )
      return;
    const { target } = event;
    const index = items.findIndex((item) => item.contains(target));
    if (index < 0) return;
    // The nearest turn of the row on which this item is at the start edge.
    lock(index + Math.round((-state.x / pitch - index) / items.length) * items.length);
  });
  hooks('data-carousel-prev').forEach((button) => button.addEventListener('click', () => step(-1)));
  hooks('data-carousel-next').forEach((button) => button.addEventListener('click', () => step(1)));
  const region = track.closest('[data-circle-cursor]');
  region?.addEventListener('cursor:prev', () => step(-1));
  region?.addEventListener('cursor:next', () => step(1));
  track.addEventListener('dragstart', (event) => event.preventDefault());

  track.addEventListener(
    'wheel',
    (event) => {
      if (event.ctrlKey || Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
      event.preventDefault();
      gsap.killTweensOf(state);
      free = false;
      driftFrom = Infinity;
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
    if (event.key === 'ArrowLeft') step(-1);
    else if (event.key === 'ArrowRight') step(1);
    else return;
    event.preventDefault();
  });

  // The items move by transform: the browser must not scroll the track itself (to a focused or found item).
  track.addEventListener('scroll', () => {
    if (track.scrollLeft) track.scrollLeft = 0;
  });

  new ResizeObserver(measure).observe(track);
  measure();

  new IntersectionObserver(([entry]) => {
    gsap.ticker.remove(drift);
    if (!entry?.isIntersecting) return;
    driftFrom = Math.max(driftFrom, performance.now() + DRIFT_REST);
    gsap.ticker.add(drift);
  }).observe(track);
}

export function initLoopCarousels(): void {
  document.querySelectorAll<HTMLElement>('[data-carousel][data-loop]').forEach(setUp);
}
