/**
 * Splash island: plays the Home intro (see components/sections/Splash.astro).
 *
 * Only runs when SplashBoot flagged <html data-splash="load"> before first paint (once per
 * browser session, never under prefers-reduced-motion). While it plays the page is locked
 * (global.css) and the header is hidden (Header's splash variants).
 *
 * Timeline (t = 0 at start):
 *   0 - 2600ms   the counter eases 0 -> 100 on the red panel
 *   +250ms       after the counter ends: the panel slides up off the screen (1s, ease-in-out) while the
 *                logo moves and shrinks onto the header's logo, and the header fades in 450ms later (500ms)
 *   then         overlay removed, flags cleared: the header's own logo takes over in the same place
 *
 * When Home is reached through a page transition (first visit this session, arriving from another
 * page), the timeline starts once the transition has finished, so the count is not played behind
 * the wipe.
 */

import { whenPageReady } from '@/lib/page-ready';

const COUNT_MS = 2600;
const SLIDE_DELAY_MS = 250;
const SLIDE_MS = 1000;
const SLIDE_EASE = 'cubic-bezier(0.76, 0, 0.24, 1)';
const HEADER_FADE = { duration: 500, delay: 450 };

/** Ease-in-out quad: accelerates over the first half, decelerates over the second. */
const easeInOut = (e: number): number => (e < 0.5 ? 2 * e * e : 1 - (-2 * e + 2) ** 2 / 2);

export function initSplash(): void {
  const root = document.documentElement;
  const overlay = document.querySelector<HTMLElement>('[data-splash-overlay]');
  if (!overlay || root.dataset.splash !== 'load' || overlay.dataset.splashReady) return;
  overlay.dataset.splashReady = 'true';

  const panel = overlay.querySelector<HTMLElement>('[data-splash-panel]');
  const counter = overlay.querySelector<HTMLElement>('[data-splash-counter]');
  const logo = overlay.querySelector<HTMLElement>('[data-splash-logo]');
  const target = document.querySelector<HTMLElement>('[data-header-logo]');
  const header = document.querySelector<HTMLElement>('[data-header]');

  const finish = (): void => {
    overlay.remove();
    root.removeAttribute('data-splash');
  };
  if (!panel || !counter) {
    finish();
    return;
  }

  const slide = (): void => {
    overlay.style.pointerEvents = 'none';
    root.dataset.splash = 'slide';
    const timing = { duration: SLIDE_MS, easing: SLIDE_EASE, fill: 'forwards' } as const;
    const away = panel.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(-100%)' }], timing);
    if (logo && target) {
      const from = logo.getBoundingClientRect();
      const to = target.getBoundingClientRect();
      const move = `translate(${to.left - from.left}px, ${to.top - from.top}px) scale(${to.width / from.width})`;
      logo.animate([{ transform: 'none' }, { transform: move }], timing);
    }
    away.addEventListener('finish', finish);
    header?.animate([{ opacity: 0 }, { opacity: 1 }], { ...HEADER_FADE, easing: 'ease', fill: 'backwards' });
  };

  let start = 0;
  const tick = (now: number): void => {
    const elapsed = Math.min(1, (now - start) / COUNT_MS);
    counter.textContent = `${Math.round(easeInOut(elapsed) * 100)}%`;
    if (elapsed < 1) {
      requestAnimationFrame(tick);
      return;
    }
    window.setTimeout(slide, SLIDE_DELAY_MS);
  };
  void whenPageReady().then(() => {
    start = performance.now();
    requestAnimationFrame(tick);
  });
}
