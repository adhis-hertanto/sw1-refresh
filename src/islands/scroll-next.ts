/**
 * Scroll next island: [data-scroll-next] links glide to the section they point at instead of jumping (the
 * heroes' down arrow, Apply Now on a job page), and "#" glides to the top (Back to top). The glide is
 * islands/slow-scroll's; under reduced motion the browser jumps as usual. Focus moves along, as it does
 * with a plain anchor. One listener on the document, started by the BaseLayout. Idempotent.
 */
import { glideTo } from './slow-scroll';

let started = false;

export function initScrollNext(): void {
  if (started) return;
  started = true;
  document.addEventListener('click', (event) => {
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link =
      event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[data-scroll-next]') : null;
    if (!link) return;
    const toTop = link.getAttribute('href') === '#';
    const target = toTop ? document.body : document.getElementById(link.hash.slice(1));
    if (!target || !glideTo(toTop ? 0 : target)) return;
    event.preventDefault();
    target.tabIndex = -1;
    target.style.outline = 'none';
    target.focus({ preventScroll: true });
    if (toTop) target.removeAttribute('tabindex');
  });
}
