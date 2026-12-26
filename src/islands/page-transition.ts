/**
 * Page transition island: the script side of the cross-document View Transitions in
 * styles/global.css (the old page drifts up and dims, the new one wipes up from the bottom).
 *
 * - pageswap (old page, as it is left): when the page is at its top, the transition gets the
 *   `header-stays` type (the new page adds it too, from a sessionStorage note, in BaseLayout's head
 *   script), and the CSS then gives the header its own view-transition-name so it holds still
 *   while the pages move. The header is absolute and scrolls away with the page, so from a
 *   scrolled page it would otherwise fly in from above; there it simply goes with the page.
 *   After islands/card-expand.ts it gets the `card-expand` type instead: the old page, covered by the
 *   next page's hero image, dissolves into the new one.
 * - pagereveal (new page): once the transition is over, a scroll event re-runs the scroll-driven
 *   islands (Home and Join Us stages, Capabilities list and approach, sticky stack) so they match
 *   the restored scroll position. The splash, the appear animations and the menu wait for or
 *   settle around the transition themselves (lib/page-ready.ts, islands/menu.ts).
 *
 * Browsers without the events do nothing here and navigate as normal.
 */
import { whenPageReady } from '@/lib/page-ready';

const TOP_TOLERANCE = 2;
const NOTE = 'sw1-header-stays';

export function initPageTransition(): void {
  window.addEventListener('pageswap', (event) => {
    const transition = (event as Event & { viewTransition?: ViewTransition | null }).viewTransition;
    if (!transition) return;
    // A card has just been expanded over this page (islands/card-expand.ts): dissolve, nothing else.
    const expanded = document.documentElement.hasAttribute('data-card-expanding');
    if (expanded) transition.types.add('card-expand');
    const atTop =
      !expanded && window.scrollY <= TOP_TOLERANCE && document.querySelector('[data-header]') !== null;
    if (atTop) transition.types.add('header-stays');
    // Types are not carried over to the new page; leave it a note (read in BaseLayout's head script).
    try {
      if (atTop) window.sessionStorage.setItem(NOTE, '1');
      else window.sessionStorage.removeItem(NOTE);
    } catch {
      // Storage blocked: the header simply goes with the page.
    }
  });

  void whenPageReady().then(() => {
    window.dispatchEvent(new Event('scroll'));
  });
}
