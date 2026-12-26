/**
 * Home stage island: the scroll-driven project cards of the "All Projects" stage (see
 * components/sections/ProjectsStage.astro).
 *
 * Active in "stage mode" (JavaScript on, no reduced-motion preference), on phones and desktop alike;
 * otherwise the page keeps its static layout and this script touches nothing. The panel is held in
 * place with CSS `position: sticky`; this script only reads the scroll position and writes styles.
 * With H the panel height and `scrolled` how far the page has moved into the stage (0 at its top):
 *   y = H + 40 + (e x H - scrolled - 0.45 H) x s        card top, px below the panel's top edge
 *   opacity = (H - y) / (0.45 H)               0 at the bottom edge, 1 from 55% of the way up
 * The 0.45 H head start puts the first cards in view before the panel pins, so it never arrives empty.
 * `scrolled` stops where the panel unpins, so the last cards leave with it instead of racing ahead.
 * e (entry) and s (speed) come from each card's data-e / data-s (1024px and up) or data-me /
 * data-ms (phones; a card without them is not shown there). Cards fade in as they rise, are not
 * clickable below 30% opacity and are hidden from keyboard and screen readers at 0.
 *
 * Markup contract: [data-projects-stage] (outer) > [data-projects-pin] (panel) > [data-stage-card].
 * Idempotent; follows resizes and breakpoint changes in both directions.
 */

const STAGE_QUERY = '(prefers-reduced-motion: no-preference)';
const DESKTOP_QUERY = '(min-width: 64rem)';
const ENTRY_GAP = 40;
const FADE_SHARE = 0.45;
const HEAD_START = 0.45;
const CLICKABLE_FROM = 0.3;

const clamp = (value: number, min = 0, max = 1): number => Math.min(max, Math.max(min, value));

interface Card {
  el: HTMLElement;
  desktop: { s: number; e: number };
  phone: { s: number; e: number } | null;
}

function readCard(el: HTMLElement): Card {
  const phone =
    el.dataset.ms !== undefined && el.dataset.me !== undefined
      ? { s: Number(el.dataset.ms), e: Number(el.dataset.me) }
      : null;
  return { el, desktop: { s: Number(el.dataset.s), e: Number(el.dataset.e) }, phone };
}

function setUpStage(outer: HTMLElement): void {
  if (outer.dataset.stageReady) return;
  const pin = outer.querySelector<HTMLElement>('[data-projects-pin]');
  if (!pin) return;
  outer.dataset.stageReady = 'true';

  const cards = Array.from(outer.querySelectorAll<HTMLElement>('[data-stage-card]')).map(readCard);
  const stage = window.matchMedia(STAGE_QUERY);
  const desktop = window.matchMedia(DESKTOP_QUERY);
  let live = false;
  let frame = 0;

  const render = (): void => {
    frame = 0;
    const height = pin.clientHeight;
    const box = outer.getBoundingClientRect();
    const travel = clamp(-box.top, 0, box.height - height) + HEAD_START * height;
    for (const card of cards) {
      const motion = desktop.matches ? card.desktop : card.phone;
      if (!motion) continue;
      const y = height + ENTRY_GAP + (motion.e * height - travel) * motion.s;
      const opacity = clamp((height - y) / (height * FADE_SHARE));
      const style = card.el.style;
      style.top = '0px';
      style.transform = `translate3d(0, ${Math.round(y)}px, 0)`;
      style.opacity = opacity.toFixed(3);
      style.pointerEvents = opacity > CLICKABLE_FROM ? 'auto' : 'none';
      style.visibility = opacity > 0 ? 'visible' : 'hidden';
    }
  };

  const queue = (): void => {
    if (!frame) frame = requestAnimationFrame(render);
  };

  const reset = (): void => {
    for (const { el } of cards) {
      el.style.top = el.style.transform = el.style.opacity = '';
      el.style.pointerEvents = el.style.visibility = '';
    }
  };

  const update = (): void => {
    if (stage.matches === live) {
      if (live) queue();
      return;
    }
    live = stage.matches;
    if (live) {
      window.addEventListener('scroll', queue, { passive: true });
      window.addEventListener('resize', queue);
      render();
    } else {
      window.removeEventListener('scroll', queue);
      window.removeEventListener('resize', queue);
      cancelAnimationFrame(frame);
      frame = 0;
      reset();
    }
  };

  stage.addEventListener('change', update);
  desktop.addEventListener('change', update);
  update();
}

export function initHomeStage(): void {
  for (const outer of document.querySelectorAll<HTMLElement>('[data-projects-stage]')) setUpStage(outer);
}
