/**
 * Sticky stack island: fallback behaviour for [data-sticky-stack] wrappers of StackPanel panels.
 *
 * While the next panel rises over a pinned one, each panel's content ([data-stack-inner]) is moved up
 * by the panel's own distance from the top of the viewport (clamped to its height), so the content
 * holds still, and a mask opens it from the centre (after the first WAIT share of the way).
 *
 * Where CSS scroll-driven animations are supported (StackPanel's stylesheet) this island does
 * nothing: the compositor drives the effect. Otherwise one requestAnimationFrame-coalesced scroll
 * handler runs on cached geometry (panel tops and heights, measured only on setup and resize, never
 * while scrolling), writes transforms and masks only, skips unchanged values and promotes just the panels
 * about to move.
 *
 * The effect is live only while the `stack` condition holds (viewport at least 640px tall and no
 * reduced-motion preference); otherwise listeners are removed and every transform is cleared.
 * Idempotent.
 */

const LIVE = '(min-height: 40rem) and (max-aspect-ratio: 9/4) and (prefers-reduced-motion: no-preference)';
const WAIT = 0.2;
const NATIVE = typeof CSS !== 'undefined' && CSS.supports('animation-timeline: scroll()');

function setUpStack(stack: HTMLElement): void {
  if (stack.dataset.stackReady) return;
  stack.dataset.stackReady = 'true';
  if (NATIVE) return;

  const panels = Array.from(stack.querySelectorAll<HTMLElement>('[data-stack-panel]'));
  const inners = panels.map((panel) => panel.querySelector<HTMLElement>('[data-stack-inner]'));
  const live = window.matchMedia(LIVE);
  let tops: number[] = [];
  let heights: number[] = [];
  let frame = 0;

  /** Natural (unpinned) document top and height of every panel; the only layout reads. */
  const measure = (): void => {
    let top = stack.getBoundingClientRect().top + window.scrollY;
    heights = panels.map((panel) => panel.offsetHeight);
    tops = heights.map((height) => {
      const current = top;
      top += height;
      return current;
    });
  };

  const paint = (): void => {
    const y = window.scrollY;
    inners.forEach((inner, index) => {
      if (!inner) return;
      const height = heights[index] ?? 0;
      const ahead = (tops[index] ?? 0) - y;
      const value = live.matches ? Math.round(Math.min(height, Math.max(0, ahead)) * 10) / 10 : 0;
      const transform = value === 0 ? '' : `translate3d(0, ${-value}px, 0)`;
      if (inner.style.transform !== transform) inner.style.transform = transform;
      const progress = height > 0 ? 1 - value / height : 1;
      const inset = 50 * (1 - Math.max(0, (progress - WAIT) / (1 - WAIT)));
      const clipPath = value === 0 ? '' : `inset(${inset.toFixed(2)}%)`;
      if (inner.style.clipPath !== clipPath) inner.style.clipPath = clipPath;
      const willChange = live.matches && ahead > 0 && ahead < height * 2 ? 'transform' : '';
      if (inner.style.willChange !== willChange) inner.style.willChange = willChange;
    });
  };

  const update = (): void => {
    frame = 0;
    paint();
  };

  const schedule = (): void => {
    if (!frame) frame = requestAnimationFrame(update);
  };

  const onResize = (): void => {
    measure();
    schedule();
  };

  const sync = (): void => {
    if (live.matches) {
      measure();
      window.addEventListener('scroll', schedule, { passive: true });
      window.addEventListener('resize', onResize);
      paint();
    } else {
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', onResize);
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      paint();
    }
  };

  live.addEventListener('change', sync);
  sync();
}

export function initStickyStacks(): void {
  document.querySelectorAll<HTMLElement>('[data-sticky-stack]').forEach(setUpStack);
}
