/**
 * Card expand island: the page transition from an image card to a page that opens on a full-bleed
 * hero. The clicked card's picture grows from its place to fill the screen (GSAP) while it dissolves
 * into the hero image of the next page; then the browser navigates, and because that page opens on the
 * same picture in the same place, only its text and header appear.
 *
 * Markup: [data-expand-to="<hero image URL>"] on the picture frame inside the card's link. Cards
 * leading to pages without such a hero leave it out and keep the normal page transition.
 *
 * Handover: a sessionStorage note, read by BaseLayout's head script, sets data-card-arrival on the next
 * page's <html>: the hero image is then not faded in (islands/appear.ts), and the cross-document view
 * transition is a plain dissolve (`card-expand` type, styles/global.css). Browsers without view
 * transitions swap the pages directly. Modified clicks, new tabs and reduced motion navigate as normal.
 */
import { gsap } from 'gsap';

const NOTE = 'sw1-card-expand';
const DURATION = 1;
/** Longest wait for the hero image once the picture fills the screen (s). */
const MAX_WAIT = 1.5;
const FILL = 'absolute inset-0 size-full object-cover';

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
const prepared = new Map<string, HTMLImageElement>();

const cardAt = (target: EventTarget | null): { link: HTMLAnchorElement; frame: HTMLElement } | null => {
  const link = target instanceof Element ? target.closest<HTMLAnchorElement>('a[href]') : null;
  const frame = link?.querySelector<HTMLElement>('[data-expand-to]');
  return link && frame ? { link, frame } : null;
};

/** Starts loading the next page and its hero image. */
function prepare(link: HTMLAnchorElement, src: string): HTMLImageElement {
  const known = prepared.get(src);
  if (known) return known;
  const hero = new Image();
  hero.src = src;
  hero.alt = '';
  prepared.set(src, hero);
  const hint = document.createElement('link');
  hint.rel = 'prefetch';
  hint.href = link.href;
  document.head.append(hint);
  return hero;
}

/** A still of what the card shows now: the playing video's frame, the photo it is on, or its picture. */
function still(frame: HTMLElement): HTMLElement | null {
  const video = frame.querySelector<HTMLVideoElement>('video[data-playing]');
  if (video?.videoWidth) {
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext('2d')?.drawImage(video, 0, 0);
    return canvas;
  }
  const settled = Array.from(frame.querySelectorAll<HTMLImageElement>('[data-photo-layer]')).filter(
    (layer) => layer.getAnimations().length === 0,
  );
  const source = settled.at(-1) ?? frame.querySelector('img');
  if (!source) return null;
  const image = new Image();
  image.src = source.currentSrc || source.src;
  image.alt = '';
  return image;
}

let overlay: HTMLElement | null = null;

function reset(): void {
  overlay?.remove();
  overlay = null;
  document.documentElement.removeAttribute('data-card-expanding');
}

function expand(link: HTMLAnchorElement, frame: HTMLElement): void {
  const picture = still(frame);
  const hero = prepare(link, frame.dataset.expandTo ?? '');
  const go = (): void => {
    try {
      window.sessionStorage.setItem(NOTE, '1');
    } catch {
      // Storage blocked: the next page arrives with the normal transition.
    }
    window.location.assign(link.href);
  };

  // The box starts on the card, tilt included; getBoundingClientRect alone would give the tilted outline.
  const outline = frame.getBoundingClientRect();
  const width = frame.offsetWidth;
  const height = frame.offsetHeight;
  const tilted = frame.closest<HTMLElement>('[data-tilt]');

  const box = document.createElement('div');
  box.setAttribute('aria-hidden', 'true');
  box.className = 'fixed z-(--z-modal) touch-none overflow-hidden bg-placeholder-dark';
  // Slow scroll (Lenis) leaves prevented wheel events alone, so the page behind stays put.
  box.addEventListener('wheel', (event) => event.preventDefault(), { passive: false });
  if (picture) {
    picture.className = FILL;
    box.append(picture);
  }
  hero.className = FILL;
  box.append(hero);
  overlay = box;

  gsap.set(hero, { opacity: 0 });
  gsap.set(box, {
    left: outline.left + (outline.width - width) / 2,
    top: outline.top + (outline.height - height) / 2,
    width,
    height,
    borderRadius: getComputedStyle(frame).borderRadius,
    rotation: Number(tilted?.dataset.tilt ?? 0),
  });
  document.body.append(box);
  document.documentElement.setAttribute('data-card-expanding', '');

  const loaded = hero.decode().catch(() => undefined);
  const grown = gsap.to(box, {
    left: 0,
    top: 0,
    width: window.innerWidth,
    height: window.innerHeight,
    borderRadius: 0,
    rotation: 0,
    duration: DURATION,
    ease: 'expo.inOut',
  });
  const dissolved = loaded.then(() =>
    gsap.to(hero, {
      opacity: 1,
      duration: 0.5,
      ease: 'power1.inOut',
      delay: Math.max(0, DURATION * 0.4 - grown.time()),
    }),
  );
  const giveUp = new Promise((resolve) => gsap.delayedCall(DURATION + MAX_WAIT, resolve));
  void Promise.all([grown, Promise.race([dissolved, giveUp])]).then(() => {
    if (overlay === box) go();
  });
}

let ready = false;

export function initCardExpand(): void {
  if (ready) return;
  ready = true;

  document.addEventListener(
    'pointerover',
    (event) => {
      const card = reduced.matches ? null : cardAt(event.target);
      if (card) prepare(card.link, card.frame.dataset.expandTo ?? '');
    },
    { passive: true },
  );
  document.addEventListener('click', (event) => {
    if (event.defaultPrevented || event.button !== 0 || reduced.matches) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const card = cardAt(event.target);
    if (!card || (card.link.target && card.link.target !== '_self')) return;
    event.preventDefault();
    if (!overlay) expand(card.link, card.frame);
  });
  // Coming back to this page from the browser's memory: it must not still be covered.
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) reset();
  });
}
