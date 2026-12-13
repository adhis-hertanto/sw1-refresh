/**
 * Page-ready: resolves once the page is on screen for good, that is after the cross-document view
 * transition that revealed it (see the head script in layouts/BaseLayout.astro and
 * islands/page-transition.ts). Without a transition (first visit, reload, no support, reduced
 * motion) it resolves at once. Islands that start a timeline on load (the Home splash, the appear
 * animations) wait for it so nothing plays behind the wipe.
 */
export function whenPageReady(): Promise<void> {
  return window.__swPageReady ?? Promise.resolve();
}
