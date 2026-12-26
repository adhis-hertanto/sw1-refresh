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

let lenis: Lenis | null = null;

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

  // End any easing still running, so it cannot override a jump (Back to top, view toggle, Page Down).
  const settle = (): void => {
    if (lenis?.isScrolling === 'smooth') lenis.scrollTo(window.scrollY, { immediate: true, force: true });
  };
  document.addEventListener('click', settle, { capture: true });
  document.addEventListener('keydown', settle, { capture: true });
}
