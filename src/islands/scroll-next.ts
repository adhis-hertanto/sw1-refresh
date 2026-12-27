/**
 * Scroll next island: [data-scroll-next] links glide to the section they point at instead of jumping.
 * With reduced motion the browser jumps as usual. Focus moves along, as it does with a plain anchor.
 * Idempotent.
 */
export function initScrollNext(): void {
  document.querySelectorAll<HTMLAnchorElement>('a[data-scroll-next]').forEach((link) => {
    if (link.dataset.scrollNextReady) return;
    link.dataset.scrollNextReady = 'true';
    link.addEventListener('click', (event) => {
      const target = document.getElementById(link.hash.slice(1));
      if (!target || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      event.preventDefault();
      target.tabIndex = -1;
      target.style.outline = 'none';
      target.focus({ preventScroll: true });
      target.scrollIntoView({ behavior: 'smooth' });
    });
  });
}
