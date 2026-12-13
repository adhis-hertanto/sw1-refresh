/**
 * Sticky stack island: behaviour for [data-sticky-stack] wrappers of StackPanel panels.
 *
 * While the next panel slides up over a pinned one, each panel's content ([data-stack-inner]) is
 * moved up by the panel's own distance from the top of the viewport (clamped to its height), so
 * the content holds still and the panel reveals it from the bottom like a curtain. Updates run in
 * requestAnimationFrame on scroll and resize.
 *
 * The effect is live only while the `stack` condition holds (viewport at least 640px tall and no
 * reduced-motion preference); otherwise listeners are removed and every transform is cleared.
 * Idempotent.
 */

const LIVE = '(min-height: 40rem) and (prefers-reduced-motion: no-preference)';

function setUpStack(stack: HTMLElement): void {
  if (stack.dataset.stackReady) return;
  stack.dataset.stackReady = 'true';

  const panels = Array.from(stack.querySelectorAll<HTMLElement>('[data-stack-panel]'));
  const inners = panels.map((panel) => panel.querySelector<HTMLElement>('[data-stack-inner]'));
  const live = window.matchMedia(LIVE);
  let frame = 0;

  const paint = (offset: (index: number) => number): void => {
    inners.forEach((inner, index) => {
      if (!inner) return;
      const value = offset(index);
      const transform = value === 0 ? '' : `translate3d(0, ${-value}px, 0)`;
      if (inner.style.transform !== transform) inner.style.transform = transform;
      inner.style.willChange = live.matches ? 'transform' : '';
    });
  };

  const update = (): void => {
    frame = 0;
    paint((index) => {
      const panel = panels[index];
      if (!panel) return 0;
      const top = panel.getBoundingClientRect().top;
      return Math.round(Math.min(panel.offsetHeight, Math.max(0, top)) * 10) / 10;
    });
  };

  const schedule = (): void => {
    if (!frame) frame = requestAnimationFrame(update);
  };

  const sync = (): void => {
    if (live.matches) {
      window.addEventListener('scroll', schedule, { passive: true });
      window.addEventListener('resize', schedule);
      update();
    } else {
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      paint(() => 0);
    }
  };

  live.addEventListener('change', sync);
  sync();
}

export function initStickyStacks(): void {
  document.querySelectorAll<HTMLElement>('[data-sticky-stack]').forEach(setUpStack);
}
