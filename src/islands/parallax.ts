/**
 * Parallax island: fallback for [data-parallax] (see components/ui/ParallaxFrame.astro).
 *
 * Where CSS scroll-driven animations are supported this does nothing. Otherwise it shifts the picture inside its
 * frame on scroll, once per frame. With reduced motion the picture stays centred. Idempotent.
 */

const NATIVE = typeof CSS !== 'undefined' && CSS.supports('animation-timeline: view()');

function setUp(frame: HTMLElement): void {
  if (NATIVE || frame.dataset.parallaxReady) return;
  const layer = frame.querySelector<HTMLElement>('[data-parallax-layer]');
  if (!layer) return;
  frame.dataset.parallaxReady = 'true';
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  let request = 0;

  const update = (): void => {
    request = 0;
    const rect = frame.getBoundingClientRect();
    const progress = Math.min(
      1,
      Math.max(0, (window.innerHeight - rect.top) / (window.innerHeight + rect.height)),
    );
    // How far the layer reaches past the frame on one side, all of it used from end to end.
    const reach = (layer.offsetHeight - frame.offsetHeight) / 2;
    layer.style.transform = reduced.matches
      ? ''
      : `translate3d(0, ${((progress * 2 - 1) * reach).toFixed(2)}px, 0)`;
  };
  const schedule = (): void => {
    if (!request) request = requestAnimationFrame(update);
  };

  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule);
  reduced.addEventListener('change', schedule);
  update();
}

export function initParallax(): void {
  document.querySelectorAll<HTMLElement>('[data-parallax]').forEach(setUp);
}
