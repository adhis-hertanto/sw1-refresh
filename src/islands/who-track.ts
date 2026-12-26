/**
 * Who we are track island: turns page scrolling into sideways movement of the cards (see
 * components/sections/WhoWeAre.astro).
 *
 * Active when motion is allowed; otherwise the track stays a normal sideways-scrolling row. The frame
 * is held in place with CSS `position: sticky`; this script gives the outer box the height that takes
 * the scroll, then moves the track 1:1 with it until the last card is in view, holds a moment, and
 * lets the page go on. On the way in the row slides over from the right. Each card enters the screen
 * tilted and straightens as it moves in (data-tilt holds the current angle, for islands/card-expand.ts).
 *
 * Where it is held: heading and cards centred together if both fit on screen (phones, tall windows);
 * otherwise the cards alone are centred, and the gap (--gap) grows so the heading has just left.
 *
 * Markup: [data-who-outer] > [data-who-frame] > [data-who-track] > cards. Keyboard focus on a card
 * scrolls the page to where that card is in view.
 */

/** Room kept clear above and below when the heading is held too: the site header (px). */
const CLEAR = 88;
/** Extra gap so the letters hanging below the heading's last line are off screen too (px). */
const DESCENDERS = 16;
/** Scroll spent on the last card before the page moves on, and how far off the row starts (shares). */
const HOLD = 0.2;
const LEAD = 0.3;
/** Angle a card enters at (deg), and the share of the screen it crosses before it is straight. */
const TILT = 9;
const TILT_RUN = 0.55;

const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));

function setUp(outer: HTMLElement): void {
  if (outer.dataset.whoReady) return;
  const frame = outer.querySelector<HTMLElement>('[data-who-frame]');
  const track = outer.querySelector<HTMLElement>('[data-who-track]');
  if (!frame || !track) return;
  outer.dataset.whoReady = 'true';

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const cards = Array.from(track.children).filter((card) => card instanceof HTMLElement);
  let queued = 0;
  let travel = 0;
  let pinTop = 0;
  let approach = 1;

  const render = (): void => {
    queued = 0;
    if (reduced.matches) return;
    const past = pinTop - outer.getBoundingClientRect().top;
    const x = past < 0 ? clamp(-past / approach, 0, 1) * LEAD * frame.clientWidth : -clamp(past, 0, travel);
    track.style.transform = `translate3d(${x.toFixed(1)}px, 0, 0)`;

    const width = frame.clientWidth;
    const inset = cards[0]?.offsetLeft ?? 0;
    // While the section is still arriving, no card is further along than the section itself.
    const arrived = past < 0 ? 1 - clamp(-past / approach, 0, 1) : 1;
    for (const card of cards) {
      // Never longer than the way the last card has, so that one is straight when the row stops.
      const run = Math.min(width * TILT_RUN, inset + card.offsetWidth);
      const progress = Math.min(arrived, clamp((width - card.offsetLeft - x) / run, 0, 1));
      const angle = TILT * (1 - progress) ** 2;
      card.style.transform = angle > 0.01 ? `rotate(${angle.toFixed(2)}deg)` : '';
      card.dataset.tilt = angle.toFixed(2);
    }
  };
  const queue = (): void => {
    if (!queued) queued = requestAnimationFrame(render);
  };

  const measure = (): void => {
    frame.style.removeProperty('--gap');
    if (reduced.matches) {
      outer.style.height = frame.style.top = track.style.transform = '';
      for (const card of cards) {
        card.style.transform = '';
        delete card.dataset.tilt;
      }
      return;
    }
    const screen = document.documentElement.clientHeight;
    const row = track.offsetHeight;
    const centred = Math.max(0, (screen - row) / 2);
    if (frame.offsetHeight + CLEAR * 2 <= screen) {
      pinTop = (screen - frame.offsetHeight) / 2;
    } else {
      frame.style.setProperty('--gap', `max(var(--size-who-gap), ${centred + DESCENDERS}px)`);
      pinTop = centred - (frame.offsetHeight - row);
    }
    travel = Math.max(0, track.offsetWidth - frame.clientWidth);
    approach = Math.max(1, screen - (pinTop + frame.offsetHeight - row));
    frame.style.top = `${pinTop}px`;
    outer.style.height = `${frame.offsetHeight + travel + screen * HOLD}px`;
    render();
  };

  track.addEventListener('focusin', (event) => {
    const link = event.target;
    if (reduced.matches || !(link instanceof HTMLElement) || !link.matches(':focus-visible')) return;
    const card = link.closest('li');
    if (!card) return;
    const start = window.scrollY + outer.getBoundingClientRect().top - pinTop;
    const inset = parseFloat(getComputedStyle(track).paddingLeft);
    window.scrollTo(0, start + clamp(card.offsetLeft - inset, 0, travel));
  });

  window.addEventListener('scroll', queue, { passive: true });
  window.addEventListener('resize', measure);
  reduced.addEventListener('change', measure);
  new ResizeObserver(measure).observe(track);
  void document.fonts.ready.then(measure);
  measure();
}

export function initWhoTrack(): void {
  document.querySelectorAll<HTMLElement>('[data-who-outer]').forEach(setUp);
}
