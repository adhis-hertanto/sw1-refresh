/**
 * Splash island: ends the Home loader (see components/sections/Splash.astro).
 *
 * Only runs when SplashBoot flagged <html data-splash="load"> before first paint. While it plays the page is
 * locked (global.css) and the header is hidden. Once the logo is complete and the hero's image has loaded (it
 * waits MAX_WAIT_MS for that at most) it holds a moment, then:
 *   reveal  <html data-splash="reveal">: the overlay fades out over the page, whose header and hero text
 *           come in (islands/appear.ts) while the hero's video starts from its first frame
 *   end     overlay removed, flag cleared
 */
const HOLD_MS = 350;
const FADE_MS = 600;
const MAX_WAIT_MS = 3000;

const wait = (ms: number): Promise<void> => new Promise((resolve) => window.setTimeout(resolve, ms));

export function initSplash(): void {
  const root = document.documentElement;
  const overlay = document.querySelector<HTMLElement>('[data-splash-overlay]');
  if (!overlay || root.dataset.splash !== 'load' || overlay.dataset.splashReady) return;
  overlay.dataset.splashReady = 'true';

  const logo = Promise.allSettled(overlay.getAnimations({ subtree: true }).map(({ finished }) => finished));
  const image = document.querySelector<HTMLImageElement>('[data-hero-media] img');
  const video = document.querySelector<HTMLVideoElement>('[data-hero-media] video');
  const hero = Promise.race([image?.decode().catch(() => undefined), wait(MAX_WAIT_MS)]);

  void Promise.all([logo, hero])
    .then(() => {
      // Back to the first frame, which is the hero's image, so no cut to another shot shows in the fade.
      video?.pause();
      if (video) video.currentTime = 0;
      return wait(HOLD_MS);
    })
    .then(() => {
      overlay.style.pointerEvents = 'none';
      root.dataset.splash = 'reveal';
      void video?.play().catch(() => undefined);
      const fade = overlay.animate(
        { opacity: [1, 0] },
        { duration: FADE_MS, easing: 'ease-in-out', fill: 'forwards' },
      );
      return Promise.race([fade.finished, wait(FADE_MS * 2)]);
    })
    .finally(() => {
      overlay.remove();
      root.removeAttribute('data-splash');
    });
}
