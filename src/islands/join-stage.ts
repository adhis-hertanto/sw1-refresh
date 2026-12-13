/**
 * Join stage island: the scroll-driven opening of Join Us (see components/sections/JoinStage.astro).
 *
 * Active in "stage mode" (JavaScript on, no reduced-motion preference), on phones and desktop alike;
 * otherwise the page keeps its static layout and this script touches nothing. The panel is held in
 * place with CSS `position: sticky`; this script only reads the scroll position and writes styles.
 * With H the panel height, `lifted` how far the page has moved into the stage (0 at its top) and
 * `scrolled` that minus a head start for the hero (0.45 H on desktop; none on phones, where the
 * first card enters 24px behind the hero photo so the two read as one sequence):
 *   hero text and photo   translate up by `lifted`; the text fades out between 0.9 H and 1.2 H
 *   card                  y = H + 40 + (e x H - scrolled) x s     opacity = (H - y) / (0.45 H), 0 to 1
 *   last card ("big")     rises like the others up to scrolled = 2.5 H, then over the next H grows
 *                         (eased, q from 0 to 1) from its resting box to the frame (the panel less
 *                         the page margin), is dimmed by 0.58 q, blurred by 5 q px and zoomed 5% q
 *   the other cards       fade out with q; the hero photo too
 *   heading overlay       opacity from 0 to 1 between scrolled = 3.45 H and 3.9 H
 * The stage ends at scrolled = 4.2 H (the outer box is 5.65 H tall on desktop, 5.2 H on phones),
 * leaving 0.3 H of rest. e (entry) and s (speed) come from each card's data-e / data-s.
 *
 * Phones: the culture card (the page's [data-join-culture]) is pulled up behind the panel, so the
 * expanded photo is the top of that same card. To make the two identical, the big card's photo
 * layer grows with q from the card's height to the culture card's full height (clipped by the
 * frame), so the crop, blur and dim match and the card carries on scrolling once the panel lets go.
 *
 * Markup contract: [data-join-stage] (outer) > [data-join-pin] (panel) holding [data-join-hero],
 * [data-join-photo], [data-join-card]s, [data-join-big] (with [data-join-big-media] and
 * [data-join-dim]) and [data-join-frame]. Idempotent; follows resizes in both directions.
 */

const STAGE_QUERY = '(prefers-reduced-motion: no-preference)';
const WIDE_QUERY = '(min-width: 64rem)';
const HEAD_START = 0.45;
const HEAD_START_PHONE = 0;
const TRAVEL = 4.2;
const ENTRY_GAP = 40;
const ENTRY_GAP_PHONE = 24;
const FADE_SHARE = 0.45;
const HERO_FADE_FROM = 0.9;
const HERO_FADE_SPAN = 0.3;
const EXPAND_FROM = 2.5;
const EXPAND_SPAN = 1;
const COPY_FROM = 3.45;
const COPY_SPAN = 0.45;
const DIM = 0.58;
const BLUR = 5;
const ZOOM = 0.05;

const clamp = (value: number, min = 0, max = 1): number => Math.min(max, Math.max(min, value));
const lerp = (from: number, to: number, t: number): number => from + (to - from) * t;
const ease = (x: number): number => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

function setUpStage(outer: HTMLElement): void {
  if (outer.dataset.stageReady) return;
  const pin = outer.querySelector<HTMLElement>('[data-join-pin]');
  const hero = outer.querySelector<HTMLElement>('[data-join-hero]');
  const photo = outer.querySelector<HTMLElement>('[data-join-photo]');
  const big = outer.querySelector<HTMLElement>('[data-join-big]');
  const media = outer.querySelector<HTMLElement>('[data-join-big-media]');
  const dim = outer.querySelector<HTMLElement>('[data-join-dim]');
  const frame = outer.querySelector<HTMLElement>('[data-join-frame]');
  const card = document.querySelector<HTMLElement>('[data-join-culture]');
  if (!pin || !hero || !photo || !big || !media || !dim || !frame) return;
  outer.dataset.stageReady = 'true';

  const cards = Array.from(outer.querySelectorAll<HTMLElement>('[data-join-card]')).map((el) => ({
    el,
    s: Number(el.dataset.s),
    e: Number(el.dataset.e),
  }));
  const bigMotion = { s: Number(big.dataset.s), e: Number(big.dataset.e) };
  const stage = window.matchMedia(STAGE_QUERY);
  const wide = window.matchMedia(WIDE_QUERY);
  let live = false;
  let frameId = 0;
  let rest: Box = { left: 0, top: 0, width: 0, height: 0 };
  let end: Box = { left: 0, top: 0, width: 0, height: 0 };
  /** Height of the culture card the photo grows into (phones only; 0 on desktop). */
  let cardHeight = 0;

  /** Resting box of the last card and its end box (the frame), read with the card's own styles cleared. */
  const measure = (): void => {
    big.style.left = big.style.width = big.style.height = '';
    rest = { left: big.offsetLeft, top: 0, width: big.offsetWidth, height: big.offsetHeight };
    end = {
      left: frame.offsetLeft,
      top: frame.offsetTop,
      width: frame.offsetWidth,
      height: frame.offsetHeight,
    };
    cardHeight = card && !wide.matches ? card.offsetHeight : 0;
  };

  const render = (): void => {
    frameId = 0;
    const height = pin.clientHeight;
    const headStart = wide.matches ? HEAD_START : HEAD_START_PHONE;
    const entryGap = wide.matches ? ENTRY_GAP : ENTRY_GAP_PHONE;
    const lifted = Math.min(Math.max(0, -outer.getBoundingClientRect().top), (headStart + TRAVEL) * height);
    const scrolled = Math.max(0, lifted - headStart * height);
    const q = ease(clamp((scrolled - EXPAND_FROM * height) / (EXPAND_SPAN * height)));

    const lift = `translate3d(0, ${-Math.round(lifted)}px, 0)`;
    hero.style.transform = lift;
    hero.style.opacity = (1 - clamp((lifted - HERO_FADE_FROM * height) / (HERO_FADE_SPAN * height))).toFixed(
      3,
    );
    photo.style.transform = lift;
    photo.style.opacity = (1 - q).toFixed(3);

    for (const { el, s, e } of cards) {
      const y = height + entryGap + (e * height - scrolled) * s;
      const opacity = clamp((height - y) / (height * FADE_SHARE)) * (1 - q);
      el.style.transform = `translate3d(0, ${Math.round(y)}px, 0)`;
      el.style.opacity = opacity.toFixed(3);
      el.style.visibility = opacity > 0 ? 'visible' : 'hidden';
    }

    const y0 =
      height + entryGap + (bigMotion.e * height - Math.min(scrolled, EXPAND_FROM * height)) * bigMotion.s;
    const opacity = Math.max(clamp((height - y0) / (height * FADE_SHARE)), q);
    big.style.left = `${Math.round(lerp(rest.left, end.left, q))}px`;
    big.style.width = `${Math.round(lerp(rest.width, end.width, q))}px`;
    big.style.height = `${Math.round(lerp(rest.height, end.height, q))}px`;
    big.style.transform = `translate3d(0, ${Math.round(lerp(y0, end.top, q))}px, 0)`;
    big.style.opacity = opacity.toFixed(3);
    big.style.visibility = opacity > 0 ? 'visible' : 'hidden';
    dim.style.opacity = (q * DIM).toFixed(3);
    media.style.height = cardHeight > end.height ? `${Math.round(lerp(rest.height, cardHeight, q))}px` : '';
    media.style.filter = q > 0 ? `blur(${(q * BLUR).toFixed(2)}px)` : '';
    media.style.transform = q > 0 ? `scale(${(1 + q * ZOOM).toFixed(3)})` : '';

    frame.style.opacity = clamp((scrolled - COPY_FROM * height) / (COPY_SPAN * height)).toFixed(3);
  };

  const queue = (): void => {
    if (!frameId) frameId = requestAnimationFrame(render);
  };

  const onResize = (): void => {
    measure();
    queue();
  };
  const cardWatch = card ? new ResizeObserver(onResize) : null;

  const reset = (): void => {
    for (const el of [hero, photo, big, media, dim, frame, ...cards.map((card) => card.el)]) {
      el.style.transform = el.style.opacity = el.style.visibility = el.style.filter = '';
      el.style.left = el.style.width = el.style.height = '';
    }
  };

  const update = (): void => {
    if (stage.matches === live) return;
    live = stage.matches;
    if (live) {
      window.addEventListener('scroll', queue, { passive: true });
      window.addEventListener('resize', onResize);
      if (card) cardWatch?.observe(card);
      measure();
      render();
    } else {
      window.removeEventListener('scroll', queue);
      window.removeEventListener('resize', onResize);
      cardWatch?.disconnect();
      cancelAnimationFrame(frameId);
      frameId = 0;
      reset();
    }
  };

  stage.addEventListener('change', update);
  update();
}

export function initJoinStage(): void {
  for (const outer of document.querySelectorAll<HTMLElement>('[data-join-stage]')) setUpStage(outer);
}
