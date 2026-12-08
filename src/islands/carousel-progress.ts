/**
 * Carousel progress island: drives a ProgressBar (and an optional range counter) from a
 * scrolling track (see components/ui/ProgressBar.astro).
 *
 * - Thumb width = visible share of the track (clientWidth / scrollWidth); thumb left =
 *   scroll progress x the remaining space.
 * - Counter: [data-progress-counter="<id>"] > [data-counter-current] shows the range of items
 *   in view, zero-padded with an en dash, e.g. "01–06" (the "/ 10" total is static markup).
 * Updates on scroll and when the track or its items resize. Idempotent.
 */

const pad = (n: number): string => String(n).padStart(2, '0');

function setUpProgress(bar: HTMLElement): void {
  if (bar.dataset.progressReady) return;
  const id = bar.dataset.carouselProgress;
  const track = id ? document.getElementById(id) : null;
  const thumb = bar.querySelector<HTMLElement>('[data-progress-thumb]');
  if (!id || !track || !thumb) return;
  bar.dataset.progressReady = 'true';
  const current = document
    .querySelector(`[data-progress-counter="${CSS.escape(id)}"]`)
    ?.querySelector<HTMLElement>('[data-counter-current]');

  const update = (): void => {
    const total = track.children.length;
    const max = track.scrollWidth - track.clientWidth;
    const progress = max > 0 ? Math.min(1, Math.max(0, track.scrollLeft / max)) : 0;
    const visible = track.scrollWidth > 0 ? Math.min(1, track.clientWidth / track.scrollWidth) : 1;
    thumb.style.width = `${visible * 100}%`;
    thumb.style.left = `${progress * (1 - visible) * 100}%`;
    if (!current || total === 0) return;
    const shown = Math.max(1, Math.round(visible * total));
    const first = Math.round(progress * (total - shown)) + 1;
    const last = Math.min(total, first + shown - 1);
    current.textContent = `${pad(first)}–${pad(last)}`;
  };

  let frame = 0;
  const schedule = (): void => {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      update();
    });
  };
  track.addEventListener('scroll', schedule, { passive: true });
  const observer = new ResizeObserver(schedule);
  observer.observe(track);
  Array.from(track.children).forEach((child) => observer.observe(child));
  update();
}

export function initCarouselProgress(): void {
  document.querySelectorAll<HTMLElement>('[data-carousel-progress]').forEach(setUpProgress);
}
