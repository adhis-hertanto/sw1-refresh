/**
 * Splash island: plays the Home intro (see components/sections/Splash.astro).
 *
 * Only runs when SplashBoot flagged <html data-splash="load"> before first paint (once per
 * browser session, never under prefers-reduced-motion). While it plays the page is locked
 * (global.css) and the header is hidden (Header's splash variant).
 *
 * Timeline
 *   count   the counter runs 0 -> 100 in COUNT_S; at even steps the next photo opens from the centre of the
 *           frame. A photo that has not loaded yet holds the count, up to MAX_WAIT_MS in all.
 *   grow    the label fades and the frame, now showing the hero's image, grows to the hero's place
 *   reveal  <html data-splash="reveal">: the overlay fades out over the hero, whose video starts from its
 *           first frame; the header fades in and the hero's text appears (islands/appear.ts)
 *   end     overlay removed, flag cleared
 *
 * When Home is reached through a page transition (first visit this session, arriving from another
 * page), the timeline starts once the transition has finished, so the count is not played behind
 * the wipe.
 */
import { gsap } from 'gsap';

import { whenPageReady } from '@/lib/page-ready';

const COUNT_S = 2.8;
const MAX_WAIT_MS = 6000;
const OPEN_S = 0.7;
const HOLD_S = 0.35;
const GROW_S = 1.1;
const FADE_S = 0.5;

export function initSplash(): void {
  const root = document.documentElement;
  const overlay = document.querySelector<HTMLElement>('[data-splash-overlay]');
  if (!overlay || root.dataset.splash !== 'load' || overlay.dataset.splashReady) return;
  overlay.dataset.splashReady = 'true';

  const frame = overlay.querySelector<HTMLElement>('[data-splash-frame]');
  const label = overlay.querySelector<HTMLElement>('[data-splash-label]');
  const counter = overlay.querySelector<HTMLElement>('[data-splash-counter]');
  const layers = Array.from(overlay.querySelectorAll<HTMLElement>('[data-splash-layer]'));
  const header = document.querySelector<HTMLElement>('[data-header]');
  const hero = document.querySelector<HTMLElement>('[data-hero-media]');
  const video = hero?.querySelector('video');

  const finish = (): void => {
    overlay.remove();
    root.removeAttribute('data-splash');
  };
  if (!frame || !label || !counter || !hero || layers.length === 0) {
    finish();
    return;
  }

  const loaded = layers.map(() => false);
  layers.forEach((layer, index) => {
    const image = layer.querySelector('img');
    if (image) image.loading = 'eager';
    void (image?.decode() ?? Promise.resolve())
      .catch(() => undefined)
      .then(() => {
        loaded[index] = true;
      });
  });

  const reveal = (): void => {
    overlay.style.pointerEvents = 'none';
    root.dataset.splash = 'reveal';
    void video?.play().catch(() => undefined);
    if (header) gsap.from(header, { opacity: 0, duration: FADE_S, clearProps: 'opacity' });
    gsap.to(overlay, { opacity: 0, duration: FADE_S, ease: 'power1.inOut', onComplete: finish });
  };

  const grow = (): void => {
    if (video) {
      video.pause();
      video.currentTime = 0;
    }
    const from = frame.getBoundingClientRect();
    const to = hero.getBoundingClientRect();
    gsap.to(label, { opacity: 0, duration: 0.3 });
    gsap.set(frame, { right: 'auto', bottom: 'auto', width: from.width, height: from.height });
    gsap.to(frame, {
      left: to.left - from.left,
      top: to.top - from.top,
      width: to.width,
      height: to.height,
      duration: GROW_S,
      ease: 'expo.inOut',
      onComplete: reveal,
    });
  };

  let begun = 0;
  let last = 0;
  let count = 0;
  let opened = 0;
  const tick = (now: number): void => {
    // Up to the step of the first photo that is still loading.
    const missing = now - begun < MAX_WAIT_MS ? loaded.indexOf(false) : -1;
    const limit = missing < 0 ? 1 : missing / layers.length;
    count = Math.max(count, Math.min(limit, count + (now - last) / 1000 / COUNT_S));
    last = now;
    counter.textContent = String(Math.round(count * 100));
    while (opened < layers.length && (missing < 0 || opened < missing) && count >= opened / layers.length) {
      gsap.to(layers[opened] ?? null, { clipPath: 'inset(0%)', duration: OPEN_S, ease: 'expo.out' });
      opened += 1;
    }
    if (count < 1) requestAnimationFrame(tick);
    else gsap.delayedCall(HOLD_S, grow);
  };
  void whenPageReady().then(() => {
    begun = last = performance.now();
    requestAnimationFrame(tick);
  });
}
