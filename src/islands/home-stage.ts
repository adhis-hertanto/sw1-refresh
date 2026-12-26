/**
 * Home stage island: the scroll-driven project cards of the "All Projects" stage (see
 * components/sections/ProjectsStage.astro).
 *
 * Active in "stage mode" (JavaScript on, no reduced-motion preference), on phones and desktop alike;
 * otherwise the page keeps its static layout and this script touches nothing. The panel is held in
 * place with CSS `position: sticky`; this script only reads the scroll position and writes styles.
 * With H the panel height and `scrolled` how far the page has moved into the stage (0 at its top):
 *   y = H + 40 + (e x H - scrolled - 0.45 H) x s        card top, px below the panel's top edge
 * The 0.45 H head start puts the first cards in view before the panel pins, so it never arrives empty.
 * `scrolled` stops where the panel unpins, so the last cards leave with it instead of racing ahead.
 * e (entry) and s (speed) come from each card's data-e / data-s (1024px and up) or data-me /
 * data-ms (phones; a card without them is not shown there). A card gets `data-revealed` once its
 * centre is REVEAL_LINE of the way down the viewport or higher, and loses it below that; the
 * component's CSS scales it up from nothing and hides unrevealed cards from pointer and keyboard.
 *
 * A mouse over the panel also makes the cards drift with it (eased, CSS `translate`): cards in front
 * of the title further than those behind. They settle back when it leaves.
 *
 * Markup contract: [data-projects-stage] (outer) > [data-projects-pin] (panel) > [data-stage-card].
 * Idempotent; follows resizes and breakpoint changes in both directions.
 */

const STAGE_QUERY = '(prefers-reduced-motion: no-preference)';
const DESKTOP_QUERY = '(min-width: 64rem)';
const ENTRY_GAP = 40;
const HEAD_START = 0.45;
const REVEAL_LINE = 0.95;
/** Furthest a card drifts from its place (px), in front of and behind the title. */
const DRIFT_FRONT = 36;
const DRIFT_BACK = 16;
/** Share of the remaining distance covered per 60Hz frame. */
const DRIFT_EASE = 0.08;

const clamp = (value: number, min = 0, max = 1): number => Math.min(max, Math.max(min, value));

interface Card {
  el: HTMLElement;
  desktop: { s: number; e: number };
  phone: { s: number; e: number } | null;
  height: number;
}

function readCard(el: HTMLElement): Card {
  const phone =
    el.dataset.ms !== undefined && el.dataset.me !== undefined
      ? { s: Number(el.dataset.ms), e: Number(el.dataset.me) }
      : null;
  return { el, desktop: { s: Number(el.dataset.s), e: Number(el.dataset.e) }, phone, height: 0 };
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
    const scrolled = clamp(-box.top, 0, box.height - height);
    const travel = scrolled + HEAD_START * height;
    for (const card of cards) {
      const motion = desktop.matches ? card.desktop : card.phone;
      if (!motion) continue;
      const y = height + ENTRY_GAP + (motion.e * height - travel) * motion.s;
      const centre = box.top + scrolled + y + card.height / 2;
      const style = card.el.style;
      style.top = '0px';
      style.transform = `translate3d(0, ${Math.round(y)}px, 0)`;
      card.el.toggleAttribute('data-revealed', centre < window.innerHeight * REVEAL_LINE);
    }
  };

  const queue = (): void => {
    if (!frame) frame = requestAnimationFrame(render);
  };

  const measure = (): void => {
    for (const card of cards) card.height = card.el.offsetHeight;
  };
  const resize = (): void => {
    measure();
    queue();
  };

  // Mouse drift: position in the panel from -1 to 1 on each axis, eased towards the pointer.
  const target = { x: 0, y: 0 };
  const drift = { x: 0, y: 0 };
  let driftFrame = 0;
  let lastTime = 0;

  const stepDrift = (time: number): void => {
    const frames = lastTime ? Math.min(4, (time - lastTime) / (1000 / 60)) : 1;
    lastTime = time;
    const share = 1 - (1 - DRIFT_EASE) ** frames;
    drift.x += (target.x - drift.x) * share;
    drift.y += (target.y - drift.y) * share;
    const settled = Math.hypot(target.x - drift.x, target.y - drift.y) < 0.002;
    if (settled) Object.assign(drift, target);
    for (const card of cards) {
      const motion = desktop.matches ? card.desktop : card.phone;
      const reach = motion && motion.s > 1 ? DRIFT_FRONT : DRIFT_BACK;
      card.el.style.translate = `${(drift.x * reach).toFixed(2)}px ${(drift.y * reach).toFixed(2)}px`;
    }
    driftFrame = settled ? 0 : requestAnimationFrame(stepDrift);
  };
  const driftTo = (x: number, y: number): void => {
    target.x = x;
    target.y = y;
    if (driftFrame) return;
    lastTime = 0;
    driftFrame = requestAnimationFrame(stepDrift);
  };

  pin.addEventListener('pointermove', (event) => {
    if (!live || event.pointerType === 'touch') return;
    const box = pin.getBoundingClientRect();
    driftTo(
      clamp(((event.clientX - box.left) / box.width) * 2 - 1, -1, 1),
      clamp(((event.clientY - box.top) / box.height) * 2 - 1, -1, 1),
    );
  });
  pin.addEventListener('pointerleave', () => {
    if (live) driftTo(0, 0);
  });

  const reset = (): void => {
    cancelAnimationFrame(driftFrame);
    driftFrame = 0;
    drift.x = drift.y = target.x = target.y = 0;
    for (const { el } of cards) {
      el.style.top = el.style.transform = el.style.translate = '';
      el.removeAttribute('data-revealed');
    }
  };

  const update = (): void => {
    if (stage.matches === live) {
      if (live) resize();
      return;
    }
    live = stage.matches;
    if (live) {
      window.addEventListener('scroll', queue, { passive: true });
      window.addEventListener('resize', resize);
      measure();
      render();
    } else {
      window.removeEventListener('scroll', queue);
      window.removeEventListener('resize', resize);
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
