/**
 * Footer curtain island: the footer lies still at the bottom of the screen and the page above lifts off
 * it like a curtain (the [data-curtain-live] rule in styles/global.css: sticky, one layer below).
 *
 * [data-curtain] wraps the footer; the element before it is the page content that covers it and must
 * have a solid background. Only live with motion allowed and while the footer fits on screen (a taller
 * one could never show its top), otherwise the footer simply follows the page.
 * Keyboard focus landing in a covered footer scrolls the page to its end, so focus is never hidden.
 */
function setUp(curtain: HTMLElement): void {
  if (curtain.dataset.curtainReady) return;
  curtain.dataset.curtainReady = 'true';
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

  const measure = (): void => {
    const fits = curtain.offsetHeight <= document.documentElement.clientHeight;
    curtain.toggleAttribute('data-curtain-live', fits && !reduced.matches);
  };
  curtain.addEventListener('focusin', (event) => {
    if (!curtain.hasAttribute('data-curtain-live') || !(event.target instanceof HTMLElement)) return;
    const cover = curtain.previousElementSibling?.getBoundingClientRect().bottom ?? 0;
    if (event.target.getBoundingClientRect().top < cover)
      window.scrollTo(0, document.documentElement.scrollHeight);
  });
  new ResizeObserver(measure).observe(curtain);
  window.addEventListener('resize', measure);
  reduced.addEventListener('change', measure);
  measure();
}

export function initFooterCurtain(): void {
  document.querySelectorAll<HTMLElement>('[data-curtain]').forEach(setUp);
}
