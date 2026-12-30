/**
 * Splash island: ends the Home loader (see components/sections/Splash.astro).
 *
 * Only runs when SplashBoot flagged <html data-splash="load"> before first paint. While it plays the page is
 * locked (global.css) and the header is hidden. Once the logo is complete and the hero's image has loaded (it
 * waits MAX_WAIT_MS for that at most) it holds a moment, then:
 *   reveal  <html data-splash="reveal">: the white screen slides up off the page while the logo travels to its
 *           place in the header. Two logos make the same trip: the loader's own red one, cut off at the screen's
 *           lower edge, and the header's white one under the screen, so the logo changes colour exactly
 *           where the edge passes it and the header's is in place at the end, with nothing to swap. The hero's text
 *           comes in (islands/appear.ts) and its video starts from its first frame.
 *   end     overlay removed, flag cleared
 */
const HOLD_MS = 400;
const LIFT: KeyframeAnimationOptions = {
  duration: 1100,
  easing: 'cubic-bezier(0.77, 0, 0.175, 1)',
  fill: 'both',
};
const LIFT_LIMIT_MS = 2000;
const MAX_WAIT_MS = 3000;

const wait = (ms: number): Promise<void> => new Promise((resolve) => window.setTimeout(resolve, ms));

export function initSplash(): void {
  const root = document.documentElement;
  const overlay = document.querySelector<HTMLElement>('[data-splash-overlay]');
  const logo = overlay?.querySelector<HTMLElement>('[data-splash-logo]');
  if (!overlay || !logo || root.dataset.splash !== 'load' || overlay.dataset.splashReady) return;
  overlay.dataset.splashReady = 'true';

  const complete = Promise.allSettled(
    overlay.getAnimations({ subtree: true }).map(({ finished }) => finished),
  );
  const image = document.querySelector<HTMLImageElement>('[data-hero-media] img');
  const video = document.querySelector<HTMLVideoElement>('[data-hero-media] video');
  const hero = Promise.race([image?.decode().catch(() => undefined), wait(MAX_WAIT_MS)]);
  let trip: Animation | undefined;

  const lift = async (): Promise<void> => {
    overlay.style.pointerEvents = 'none';
    root.dataset.splash = 'reveal';
    void video?.play().catch(() => undefined);

    // At the top of the page only: further down the header is away and the logo leaves with the screen.
    const slot = document.querySelector<HTMLElement>(
      '[data-header]:not([data-away], [data-solid]) [data-header-logo]',
    );
    if (slot) {
      const from = logo.getBoundingClientRect();
      const to = slot.getBoundingClientRect();
      const x = to.left - from.left;
      const y = to.top - from.top;
      // Both boxes are as tall as the mark.
      const scale = to.height / from.height;
      logo.style.transformOrigin = slot.style.transformOrigin = '0 0';
      logo.animate({ transform: ['none', `translate(${x}px, ${y}px) scale(${scale})`] }, LIFT);
      trip = slot.animate({ transform: [`translate(${-x}px, ${-y}px) scale(${1 / scale})`, 'none'] }, LIFT);
    }
    const screen = overlay.animate({ clipPath: ['inset(0 0 0 0)', 'inset(0 0 100% 0)'] }, LIFT);
    await Promise.race([screen.finished, wait(LIFT_LIMIT_MS)]);
  };

  void Promise.all([complete, hero])
    .then(() => {
      // Back to the first frame, which is the hero's image, so no cut to another shot shows as the page appears.
      video?.pause();
      if (video) video.currentTime = 0;
      return wait(HOLD_MS);
    })
    .then(lift)
    .finally(() => {
      trip?.cancel();
      overlay.remove();
      root.removeAttribute('data-splash');
    });
}
