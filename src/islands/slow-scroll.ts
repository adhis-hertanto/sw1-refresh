/**
 * Slow scroll island: mouse wheel and trackpad scrolling moves the page at a fraction of its normal
 * speed, eased (Lenis). Change WHEEL_SPEED to tune it (1 = the browser's own distance).
 *
 * Touch, keyboard and scrollbar scrolling stay native. So does everything while the page itself is
 * locked (dialogs, menu, splash, Explore canvas) and all scrolling under reduced motion.
 */
import Lenis from 'lenis';

const WHEEL_SPEED = 0.6;
const EASE = 0.1;

const isLocked = (): boolean =>
  [document.documentElement, document.body].some((el) => getComputedStyle(el).overflowY === 'hidden');

/** A glide's time grows with its distance (px a second), within these limits (s). */
const GLIDE_SPEED = 2600;
const GLIDE_MIN = 0.9;
const GLIDE_MAX = 2.2;

let lenis: Lenis | null = null;

/**
 * Glides the page to an element (its scroll margin counts) or a position; wheel or touch takes over at any time.
 * Returns false, having done nothing, under reduced motion.
 */
export function glideTo(target: HTMLElement | number): boolean {
  if (!lenis) return false;
  const distance = Math.abs(
    typeof target === 'number' ? target - window.scrollY : target.getBoundingClientRect().top,
  );
  lenis.scrollTo(target, {
    duration: Math.min(GLIDE_MAX, Math.max(GLIDE_MIN, distance / GLIDE_SPEED)),
    easing: (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2),
  });
  return true;
}

export function initSlowScroll(): void {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

  const sync = (): void => {
    if (reduced.matches) {
      lenis?.destroy();
      lenis = null;
    } else {
      lenis ??= new Lenis({
        autoRaf: true,
        lerp: EASE,
        wheelMultiplier: WHEEL_SPEED,
        // false leaves the event to the browser
        virtualScroll: ({ event }) => !event.defaultPrevented && !isLocked(),
      });
    }
  };
  reduced.addEventListener('change', sync);
  sync();

  // End any easing still running, so it cannot override a jump (view toggle, Page Down).
  const settle = (): void => {
    if (lenis?.isScrolling === 'smooth') lenis.scrollTo(window.scrollY, { immediate: true, force: true });
  };
  document.addEventListener('click', settle, { capture: true });
  document.addEventListener('keydown', settle, { capture: true });
}
