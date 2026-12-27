/**
 * View switch island: client-side switching between the views of one page, driven by a ViewToggle
 * ([data-view-toggle] with [data-view-option="<key>"] links). Used by /projects (explore, grid) and the
 * job pages (overview, application).
 *
 * - The first option is the default view. Any other view is the presence of `data-view-<key>` on <html>; CSS
 *   on the page shows one [data-view-panel] and hides the other. An inline script in the page head sets it
 *   before first paint from `?view=<key>`, so a direct load of that URL opens the view.
 * - Clicking an option switches views without a reload and pushes its URL; the back and forward buttons
 *   switch views again. Modified clicks (new tab, etc.) keep their normal link behaviour. A link inside
 *   [data-view-link="<key>"] elsewhere on the page switches too, and hands focus to the view it opens.
 * - aria-current="page" follows the active option. With a floating toggle each view keeps its scroll
 *   position; with one at the top of the page a view opens at its top.
 * - Every switch reveals the view that opens as if it had just been loaded (islands/appear.ts; the Explore
 *   canvas resets its own cards while it is hidden).
 */

import { replayAppear } from './appear';

function setUpSwitcher(toggle: HTMLElement): void {
  if (toggle.dataset.viewReady) return;
  const options = Array.from(toggle.querySelectorAll<HTMLAnchorElement>('[data-view-option]'));
  const keys = options.map((option) => option.dataset.viewOption ?? '');
  const [fallback] = keys;
  if (!fallback) return;
  toggle.dataset.viewReady = 'true';
  const keepsScroll = toggle.dataset.viewToggle === 'floating';
  const scrolls: Record<string, number> = {};
  let current: string | null = null;

  const viewFromLocation = (): string => {
    const view = new URLSearchParams(window.location.search).get('view') ?? '';
    return keys.includes(view) ? view : fallback;
  };

  function show(view: string): void {
    if (view === current) return;
    const first = current === null;
    if (current !== null && keepsScroll) scrolls[current] = window.scrollY;
    current = view;
    keys.forEach((key) => {
      if (key !== fallback) document.documentElement.toggleAttribute(`data-view-${key}`, key === view);
    });
    options.forEach((option) => {
      if (option.dataset.viewOption === view) option.setAttribute('aria-current', 'page');
      else option.removeAttribute('aria-current');
    });
    if (first && !keepsScroll) return;
    window.scrollTo({ top: scrolls[view] ?? 0, behavior: 'instant' });
    if (!first) replayAppear(Array.from(document.querySelectorAll('[data-view-panel]')));
  }

  function follow(link: HTMLAnchorElement, view: string, after?: () => void): void {
    link.addEventListener('click', (event) => {
      if (event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      if (view === current) return;
      window.history.pushState(null, '', link.href);
      show(view);
      after?.();
    });
  }

  options.forEach((option) => follow(option, option.dataset.viewOption ?? fallback));
  document.querySelectorAll<HTMLElement>('[data-view-link]').forEach((holder) => {
    const link = holder.querySelector('a');
    const view = holder.dataset.viewLink ?? '';
    if (!link || !keys.includes(view)) return;
    follow(link, view, () => {
      document.querySelector<HTMLElement>(`[data-view-panel="${view}"]`)?.focus({ preventScroll: true });
    });
  });

  window.addEventListener('popstate', () => show(viewFromLocation()));
  show(viewFromLocation());
}

/** Sets up every [data-view-toggle] on the page. Safe to call more than once. */
export function initViewSwitch(): void {
  document.querySelectorAll<HTMLElement>('[data-view-toggle]').forEach(setUpSwitcher);
}
