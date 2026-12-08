/**
 * Projects view switcher island: client-side switching between the Explore and Grid views of
 * /projects, driven by a ViewToggle ([data-view-toggle] with [data-view-option="explore|grid"] links).
 *
 * - The current view is the presence of `data-view-grid` on <html>; CSS in the two sections
 *   shows one view and hides the other. An inline script in the page head sets it before first
 *   paint from `?view=grid`, so a direct load of that URL opens the Grid.
 * - Clicking an option switches views without a reload and pushes its URL (`/projects` or
 *   `/projects?view=grid`); the back and forward buttons switch views again. Modified clicks
 *   (new tab, etc.) keep their normal link behaviour.
 * - aria-current="page" follows the active option. The Grid's scroll position is remembered
 *   while the Explore view (which does not scroll) is showing.
 */

type View = 'explore' | 'grid';

const viewFromLocation = (): View =>
  new URLSearchParams(window.location.search).get('view') === 'grid' ? 'grid' : 'explore';

function setUpSwitcher(toggle: HTMLElement): void {
  if (toggle.dataset.viewReady) return;
  toggle.dataset.viewReady = 'true';
  const options = Array.from(toggle.querySelectorAll<HTMLAnchorElement>('[data-view-option]'));
  let current: View | null = null;
  let gridScroll = 0;

  function show(view: View): void {
    if (view === current) return;
    if (current === 'grid') gridScroll = window.scrollY;
    current = view;
    document.documentElement.toggleAttribute('data-view-grid', view === 'grid');
    options.forEach((option) => {
      if (option.dataset.viewOption === view) option.setAttribute('aria-current', 'page');
      else option.removeAttribute('aria-current');
    });
    window.scrollTo(0, view === 'grid' ? gridScroll : 0);
  }

  options.forEach((option) => {
    option.addEventListener('click', (event) => {
      if (event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      const view: View = option.dataset.viewOption === 'grid' ? 'grid' : 'explore';
      if (view === current) return;
      window.history.pushState(null, '', option.href);
      show(view);
    });
  });

  window.addEventListener('popstate', () => show(viewFromLocation()));
  show(viewFromLocation());
}

/** Sets up every [data-view-toggle] on the page. Safe to call more than once. */
export function initProjectsView(): void {
  document.querySelectorAll<HTMLElement>('[data-view-toggle]').forEach(setUpSwitcher);
}
