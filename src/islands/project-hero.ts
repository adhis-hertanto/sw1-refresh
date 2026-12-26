/**
 * Project hero island: the click-through on [data-project-hero="<gallery id>"]
 * (see components/sections/ProjectHero.astro).
 *
 * - Fine pointers: the CircleCursor on the region dispatches `cursor:prev` / `cursor:next`
 *   (left / right half); both step the shared gallery index and wrap.
 * - Touch: a tap on the left / right half steps, and so does a horizontal swipe
 *   (swipe left = next). Links, buttons and [data-cursor-ignore] areas are never treated as taps.
 * - Keyboard: with the region focused, ArrowLeft / ArrowRight step.
 * - A new slide is stacked on top of the others and gets `data-hero-reveal`, which opens it from its
 *   centre (CSS; instant under reduced motion). `data-active` marks the current one. With fewer than two images nothing is wired up.
 */
import { getGalleryIndex, stepGallery, watchGallery } from './gallery-state';

const SWIPE_DISTANCE = 40;
const TAP_DISTANCE = 10;
const GHOST_CLICK_MS = 700;
const IGNORED = 'a[href], button, [data-cursor-ignore]';

function setUpHero(root: HTMLElement): void {
  if (root.dataset.projectHeroReady) return;
  root.dataset.projectHeroReady = 'true';

  const id = root.dataset.projectHero;
  const slides = Array.from(root.querySelectorAll<HTMLElement>('[data-hero-slide]'));
  if (!id || slides.length < 2) return;

  let shown = -1;
  let top = 1;
  const render = (index: number): void => {
    const count = slides.length;
    const near = new Set([index, (index + 1) % count, (index - 1 + count) % count]);
    slides.forEach((slide, i) => {
      // Slides stay display:none (so their lazy images don't load) until they neighbour the current one.
      if (near.has(i)) slide.hidden = false;
      slide.toggleAttribute('data-active', i === index);
      slide.setAttribute('aria-hidden', String(i !== index));
    });
    const slide = slides[index];
    if (slide && index !== shown) {
      slide.style.zIndex = String(++top);
      slide.removeAttribute('data-hero-reveal');
      if (shown >= 0) {
        void slide.offsetWidth; // restarts the animation if it was still running
        slide.setAttribute('data-hero-reveal', '');
      }
    }
    shown = index;
  };
  watchGallery(id, slides.length, render);
  render(getGalleryIndex(id));

  let lastTouchStep = -Infinity;
  const step = (dir: -1 | 1): void => stepGallery(id, dir);

  // A touch-capable laptop with a mouse also reports hover: its tap fires a click that the
  // circle cursor turns into cursor:next, right after the touch handler below already stepped.
  const fromCursor = (dir: -1 | 1) => (): void => {
    if (performance.now() - lastTouchStep > GHOST_CLICK_MS) step(dir);
  };
  root.addEventListener('cursor:prev', fromCursor(-1));
  root.addEventListener('cursor:next', fromCursor(1));

  root.addEventListener('keydown', (event) => {
    if (event.target !== root || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === 'ArrowLeft') step(-1);
    else if (event.key === 'ArrowRight') step(1);
    else return;
    event.preventDefault();
  });

  let press: { x: number; y: number; pointerId: number } | null = null;
  root.addEventListener('pointerdown', (event) => {
    const ignored = event.target instanceof Element && event.target.closest(IGNORED) !== null;
    press =
      event.pointerType === 'touch' && !ignored
        ? { x: event.clientX, y: event.clientY, pointerId: event.pointerId }
        : null;
  });
  root.addEventListener('pointercancel', () => {
    press = null;
  });
  root.addEventListener('pointerup', (event) => {
    if (!press || event.pointerId !== press.pointerId) return;
    const dx = event.clientX - press.x;
    const dy = event.clientY - press.y;
    press = null;

    if (Math.abs(dx) >= SWIPE_DISTANCE && Math.abs(dx) > Math.abs(dy)) {
      step(dx < 0 ? 1 : -1);
    } else if (Math.hypot(dx, dy) <= TAP_DISTANCE) {
      const rect = root.getBoundingClientRect();
      step(event.clientX - rect.left < rect.width / 2 ? -1 : 1);
    } else {
      return;
    }
    lastTouchStep = performance.now();
  });
}

export function initProjectHeroes(): void {
  document.querySelectorAll<HTMLElement>('[data-project-hero]').forEach(setUpHero);
}
