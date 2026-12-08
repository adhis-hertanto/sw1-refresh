/**
 * Infinite grid island: behaviour for [data-infinite-grid] (see sections/ProjectsGrid.astro).
 *
 * All items are in the HTML; this hides all but the first batch and reveals more as the
 * [data-grid-sentinel] block nears the viewport (IntersectionObserver, 240px ahead). Each
 * reveal waits 600ms with the [data-grid-loader] shown. [data-grid-status] reads
 * "Showing N of T · scroll to load more", then "All T projects shown".
 * Batch sizes come from data-initial-/step-desktop and -mobile (mobile = under 640px wide).
 */

const LOAD_DELAY = 600;
const LOOKAHEAD = '0px 0px 240px 0px';
const mobile = window.matchMedia('(max-width: 639px)');

function setUpGrid(root: HTMLElement): void {
  if (root.dataset.gridReady) return;
  const items = Array.from(root.querySelectorAll<HTMLElement>('[data-grid-item]'));
  const sentinel = root.querySelector<HTMLElement>('[data-grid-sentinel]');
  const loader = root.querySelector<HTMLElement>('[data-grid-loader]');
  const status = root.querySelector<HTMLElement>('[data-grid-status]');
  if (!sentinel || !loader || !status) return;
  root.dataset.gridReady = 'true';

  const total = items.length;
  const size = (kind: 'initial' | 'step') => {
    const key = `${kind}${mobile.matches ? 'Mobile' : 'Desktop'}` as const;
    return Number(root.dataset[key]) || total;
  };
  let shown = 0;
  let busy = false;

  const render = () => {
    items.forEach((item, index) => {
      item.hidden = index >= shown;
    });
    const complete = shown >= total;
    loader.hidden = complete;
    status.textContent = complete
      ? `All ${total} projects shown`
      : `Showing ${shown} of ${total} · scroll to load more`;
  };

  const observer = new IntersectionObserver(
    (entries) => {
      if (busy || shown >= total || !entries.some((entry) => entry.isIntersecting)) return;
      busy = true;
      setTimeout(() => {
        shown = Math.min(total, shown + size('step'));
        busy = false;
        render();
        if (shown >= total) {
          observer.disconnect();
          return;
        }
        observer.unobserve(sentinel);
        observer.observe(sentinel);
      }, LOAD_DELAY);
    },
    { rootMargin: LOOKAHEAD },
  );

  shown = Math.min(total, size('initial'));
  render();
  if (shown < total) observer.observe(sentinel);
}

/** Sets up every [data-infinite-grid] on the page. Safe to call more than once. */
export function initInfiniteGrid(): void {
  document.querySelectorAll<HTMLElement>('[data-infinite-grid]').forEach(setUpGrid);
}
