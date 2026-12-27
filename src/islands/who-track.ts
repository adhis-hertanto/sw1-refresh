/**
 * Who we are track island: turns page scrolling into sideways movement of the cards (see
 * components/sections/WhoWeAre.astro and ValuesTrack.astro).
 *
 * Active when motion is allowed; otherwise the track stays a normal sideways-scrolling row. The frame
 * is held in place with CSS `position: sticky`; this script gives the outer box the height that takes
 * the scroll, then moves the track 1:1 with it until the last card is in view, holds a moment, and
 * lets the page go on. On the way in the row slides over from the right.
 *
 * The cards stand on an invisible line: straight across the screen up to where the last card comes to
 * rest, then bending down through a big rounded corner. Each card keeps its distance along that line and
 * is turned to follow it, so it swings up around the corner and is straight from there on (data-tilt
 * holds the current angle, for islands/card-expand.ts).
 *
 * Where it is held: heading and cards centred together if both fit on screen (phones, tall windows);
 * otherwise the cards alone are centred, and the gap (--gap) grows so the heading has just left.

 * With [data-who-whole] on the frame the heading always stays: on a screen too short for the clear space the
 * frame is centred all the same, and one taller than the screen shows its lower end, the cards.
 *
 * Markup: [data-who-outer] > [data-who-frame] > [data-who-track] > cards. Keyboard focus on a card
 * scrolls the page to where that card is in view.
 */

import { designPx } from '@/lib/design-px';

/** Room kept clear above and below when the heading is held too: the site header (px). */
const CLEAR = 88;
/** Extra gap so the letters hanging below the heading's last line are off screen too (px). */
const DESCENDERS = 16;
/** Scroll spent on the last card before the page moves on, and how far off the row starts (shares). */
const HOLD = 0.2;
const LEAD = 0.55;
/** Radius of the line's rounded corner, in card widths: smaller bends harder. */
const CORNER = 1.6;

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

    const first = cards[0];
    if (!first) return;
    const radius = first.offsetWidth * CORNER;
    /** Where the corner starts: the middle of the last card once the row has stopped. */
    const corner = frame.clientWidth - first.offsetLeft - first.offsetWidth / 2;
    for (const card of cards) {
      // How far along the line the card's middle is past the start of the corner, and the turn there.
      const along = Math.max(0, card.offsetLeft + card.offsetWidth / 2 + x - corner);
      const turn = Math.min(along / radius, Math.PI / 2);
      const beyond = along - turn * radius;
      const dx = radius * Math.sin(turn) - along;
      const dy = radius * (1 - Math.cos(turn)) + beyond;
      const angle = (turn * 180) / Math.PI;
      card.style.transform =
        along > 0.1 ? `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px) rotate(${angle.toFixed(2)}deg)` : '';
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
    if (frame.offsetHeight + designPx(CLEAR) * 2 <= screen) {
      pinTop = (screen - frame.offsetHeight) / 2;
    } else if (frame.hasAttribute('data-who-whole')) {
      const spare = screen - frame.offsetHeight;
      pinTop = spare > 0 ? spare / 2 : spare;
    } else {
      frame.style.setProperty('--gap', `max(var(--size-who-gap), ${centred + designPx(DESCENDERS)}px)`);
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
