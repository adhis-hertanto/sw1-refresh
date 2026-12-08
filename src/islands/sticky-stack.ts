/**
 * Sticky stack island: behaviour for [data-sticky-stack] wrappers of StackPanel panels.
 *
 * Each panel's overlay ([data-stack-overlay]) darkens as the next panel slides over it:
 * opacity = clamp((h - nextTop) / h, 0, 1) x 0.75, where h is the panel's height and nextTop the
 * next panel's top edge in the viewport. The last panel never darkens. Updates run in
 * requestAnimationFrame on scroll and resize.
 *
 * The effect is live only while the `stack` condition holds (viewport at least 640px tall and no
 * reduced-motion preference); otherwise listeners are removed and every overlay is reset to 0.
 * Idempotent.
 */

const LIVE = '(min-height: 40rem) and (prefers-reduced-motion: no-preference)';
const MAX_DARKNESS = 0.75;

const clamp = (value: number): number => Math.min(1, Math.max(0, value));

function setUpStack(stack: HTMLElement): void {
  if (stack.dataset.stackReady) return;
  stack.dataset.stackReady = 'true';

  const panels = Array.from(stack.querySelectorAll<HTMLElement>('[data-stack-panel]'));
  const overlays = panels.map((panel) => panel.querySelector<HTMLElement>('[data-stack-overlay]'));
  const live = window.matchMedia(LIVE);
  let frame = 0;

  const paint = (opacity: (index: number) => number): void => {
    overlays.forEach((overlay, index) => {
      if (!overlay) return;
      const value = String(Math.round(opacity(index) * 1000) / 1000);
      if (overlay.style.opacity !== value) overlay.style.opacity = value;
    });
  };

  const update = (): void => {
    frame = 0;
    paint((index) => {
      const next = panels[index + 1];
      const panel = panels[index];
      if (!next || !panel) return 0;
      const height = panel.offsetHeight;
      if (height === 0) return 0;
      return clamp((height - next.getBoundingClientRect().top) / height) * MAX_DARKNESS;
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
