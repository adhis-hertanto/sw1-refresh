/**
 * Reveal island: fades elements marked `data-reveal` up into place the first time they scroll into view.
 *
 * One IntersectionObserver watches every `[data-reveal]`; when one enters the viewport it gets
 * `data-revealed` (once) and the observer lets it go. The CSS in styles/global.css hides unrevealed
 * elements only while <html data-js> is set and motion is allowed, so content is always visible
 * without JavaScript or with reduced motion. Elements revealed in the same pass are staggered
 * top to bottom through `--reveal-index` (capped), so grids and lists cascade instead of popping in.
 */

const STAGGER_LIMIT = 5;

export function initReveal(): void {
  const items = document.querySelectorAll<HTMLElement>('[data-reveal]:not([data-revealed])');
  if (!items.length) return;

  const show = (element: HTMLElement, index: number): void => {
    element.style.setProperty('--reveal-index', String(Math.min(index, STAGGER_LIMIT)));
    element.setAttribute('data-revealed', '');
  };

  if (typeof IntersectionObserver === 'undefined' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    items.forEach((element) => show(element, 0));
    return;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      entries
        .filter((entry) => entry.isIntersecting)
        .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top || a.boundingClientRect.left - b.boundingClientRect.left)
        .forEach((entry, index) => {
          show(entry.target as HTMLElement, index);
          observer.unobserve(entry.target);
        });
    },
    { rootMargin: '0px 0px -40px 0px' },
  );
  items.forEach((element) => observer.observe(element));
}
