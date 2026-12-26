/**
 * Hero parallax island: fallback for [data-hero-parallax] (see components/ui/HeroParallax.astro).
 *
 * Where CSS scroll-driven animations are supported this does nothing. Otherwise it zooms the image, darkens the scrim
 * and slows the text on scroll, once per frame. The pinned image is plain CSS either way.
 * With reduced motion the inline styles are cleared and the hero is static. Idempotent.
 */

const NATIVE = typeof CSS !== 'undefined' && CSS.supports('animation-timeline: view()');
const MEDIA_ZOOM = 0.15;
const SCRIM_OPACITY = 0.75;
const TEXT_SHIFT = 60;

function setUpHero(hero: HTMLElement): void {
  if (NATIVE || hero.dataset.heroParallaxReady) return;
  hero.dataset.heroParallaxReady = 'true';

  const media = hero.querySelector<HTMLElement>('[data-hero-media]');
  const scrim = hero.querySelector<HTMLElement>('[data-hero-scrim]');
  const text = hero.querySelector<HTMLElement>('[data-hero-text]');
  if (!media || !scrim || !text) return;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  let frame = 0;

  const update = (): void => {
    frame = 0;
    const rect = hero.getBoundingClientRect();
    const progress = reduced.matches ? 0 : Math.min(1, Math.max(0, -rect.top / Math.max(1, rect.height)));
    media.style.transform = progress ? `scale(${(1 + progress * MEDIA_ZOOM).toFixed(4)})` : '';
    scrim.style.opacity = progress ? (progress * SCRIM_OPACITY).toFixed(3) : '';
    text.style.transform = progress ? `translate3d(0, ${(progress * TEXT_SHIFT).toFixed(3)}%, 0)` : '';
  };
  const schedule = (): void => {
    if (!frame) frame = requestAnimationFrame(update);
  };

  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule);
  reduced.addEventListener('change', schedule);
  update();
}

export function initHeroParallax(): void {
  document.querySelectorAll<HTMLElement>('[data-hero-parallax]').forEach(setUpHero);
}
