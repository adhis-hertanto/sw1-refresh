/**
 * Night island: the page fades to black while a section marked [data-night] is on screen and back after it.
 *
 * A section counts as on screen while it crosses the middle of the window. The island only sets
 * <html data-night>; styles/global.css gives <main> its dark colours for it and fades between the two, and
 * the header follows (layout/Header.astro). Without JavaScript the page stays light. Idempotent.
 */
export function initNight(): void {
  const sections = document.querySelectorAll<HTMLElement>('[data-night]:not([data-night-ready])');
  if (sections.length === 0 || typeof IntersectionObserver === 'undefined') return;
  const root = document.documentElement;
  const inside = new Set<Element>();
  const observer = new IntersectionObserver(
    (entries) => {
      for (const { target, isIntersecting } of entries) {
        if (isIntersecting) inside.add(target);
        else inside.delete(target);
      }
      root.toggleAttribute('data-night', inside.size > 0);
    },
    { rootMargin: '-50% 0px -50% 0px' },
  );
  sections.forEach((section) => {
    section.dataset.nightReady = 'true';
    observer.observe(section);
  });
}
