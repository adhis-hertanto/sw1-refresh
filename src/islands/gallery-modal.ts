/**
 * Gallery modal island: behaviour for [data-gallery-modal="<gallery id>"], the body of the
 * project gallery dialog (see components/sections/GalleryModal.astro).
 *
 * - Shares its current index with the hero through gallery-state: opening shows the image the
 *   hero was on, and closing leaves the hero on the image you were viewing.
 * - Any [data-gallery-open="<gallery id>"] element opens the dialog; with a
 *   `data-gallery-index` it opens at that image (photo grid), without one at the current image
 *   (hero button).
 * - Prev / next buttons ([data-gallery-prev] / [data-gallery-next]) and thumbnails
 *   ([data-gallery-thumb="<index>"]) change the image; ArrowLeft / ArrowRight work anywhere in
 *   the dialog and a horizontal swipe on [data-gallery-stage] works on touch. Esc, focus,
 *   scroll lock and the Close button belong to the Modal island.
 * - While the dialog is open the images change by themselves: [data-gallery-progress] in the active thumbnail
 *   fills up, then the next image follows (back to the first after the last). It starts over whenever the
 *   image changes, and holds while the mouse is on the thumbnails, a finger is on the image, a control has
 *   keyboard focus or the tab is hidden. Not under reduced motion.
 * - A new image is stacked on the one before it and opens from its centre (`data-gallery-reveal`, CSS).
 * - The active thumbnail scrolls into view (instantly under reduced motion).
 */
import { getGalleryIndex, setGalleryIndex, stepGallery, watchGallery } from './gallery-state';
import { openModal } from './modal';

const SWIPE_DISTANCE = 40;
/** How long each image stays (ms). */
const SHOW_TIME = 5000;

let delegated = false;

const prefersReducedMotion = (): boolean => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function setUpModal(root: HTMLElement): void {
  if (root.dataset.galleryModalReady) return;
  root.dataset.galleryModalReady = 'true';

  const id = root.dataset.galleryModal;
  const dialog = root.closest('dialog');
  const slides = Array.from(root.querySelectorAll<HTMLElement>('[data-gallery-slide]'));
  const thumbs = Array.from(root.querySelectorAll<HTMLElement>('[data-gallery-thumb]'));
  if (!id || !dialog || slides.length === 0) return;

  const scrollThumbIntoView = (index: number, instant: boolean): void => {
    thumbs[index]?.scrollIntoView({
      inline: 'center',
      block: 'nearest',
      behavior: instant || prefersReducedMotion() ? 'auto' : 'smooth',
    });
  };

  let progress: Animation | null = null;
  const holds = new Set<string>();
  const stopProgress = (): void => {
    progress?.cancel();
    progress = null;
  };
  /** Moves on once the next image can be shown. */
  const advance = (from: Animation): void => {
    const next = slides[(getGalleryIndex(id) + 1) % slides.length]?.querySelector('img');
    if (next) next.loading = 'eager';
    void (next?.decode() ?? Promise.resolve())
      .catch(() => undefined)
      .then(() => {
        if (progress === from && dialog.open) stepGallery(id, 1);
      });
  };
  const startProgress = (): void => {
    stopProgress();
    const bar = thumbs[getGalleryIndex(id)]?.querySelector('[data-gallery-progress]');
    if (!bar || !dialog.open || prefersReducedMotion()) return;
    const run = bar.animate({ scale: ['0 1', '1 1'] }, { duration: SHOW_TIME, fill: 'forwards' });
    progress = run;
    run.onfinish = () => advance(run);
    if (holds.size > 0) run.pause();
  };
  const hold = (reason: string, on: boolean): void => {
    if (on) holds.add(reason);
    else holds.delete(reason);
    if (!progress || progress.playState === 'finished') return;
    if (holds.size > 0) progress.pause();
    else progress.play();
  };

  let shown = -1;
  let top = 1;
  const reveal = (index: number): void => {
    const slide = slides[index];
    if (!slide || index === shown) return;
    slides.forEach((item, i) => {
      item.toggleAttribute('data-leaving', i === shown);
      item.removeAttribute('data-gallery-reveal');
    });
    slide.style.zIndex = String(++top);
    if (shown >= 0 && dialog.open) {
      void slide.offsetWidth; // restarts the animation if it was still running
      slide.setAttribute('data-gallery-reveal', '');
    }
    shown = index;
  };
  slides.forEach((slide) =>
    slide.addEventListener('animationend', () => {
      if (!slide.hasAttribute('data-gallery-reveal')) return;
      slide.removeAttribute('data-gallery-reveal');
      slides.forEach((item) => item.removeAttribute('data-leaving'));
    }),
  );

  const render = (index: number, instant = false): void => {
    reveal(index);
    slides.forEach((slide, i) => {
      slide.toggleAttribute('data-active', i === index);
      slide.setAttribute('aria-hidden', String(i !== index));
    });
    thumbs.forEach((thumb, i) => {
      thumb.toggleAttribute('data-active', i === index);
      thumb.setAttribute('aria-current', String(i === index));
    });
    scrollThumbIntoView(index, instant);
    startProgress();
  };
  watchGallery(id, slides.length, render);
  render(getGalleryIndex(id), true);

  dialog.addEventListener('modal:open', () => {
    scrollThumbIntoView(getGalleryIndex(id), true);
    startProgress();
  });
  dialog.addEventListener('modal:close', () => {
    stopProgress();
    holds.clear();
  });
  const strip = thumbs[0]?.closest('ul');
  strip?.addEventListener('pointerenter', (event) => hold('thumbs', event.pointerType !== 'touch'));
  strip?.addEventListener('pointerleave', () => hold('thumbs', false));
  dialog.addEventListener('focusin', (event) =>
    hold('focus', event.target instanceof Element && event.target.matches(':focus-visible')),
  );
  document.addEventListener('visibilitychange', () => hold('hidden', document.hidden));

  root.querySelector('[data-gallery-prev]')?.addEventListener('click', () => stepGallery(id, -1));
  root.querySelector('[data-gallery-next]')?.addEventListener('click', () => stepGallery(id, 1));
  thumbs.forEach((thumb, i) => thumb.addEventListener('click', () => setGalleryIndex(id, i)));

  dialog.addEventListener('keydown', (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === 'ArrowLeft') stepGallery(id, -1);
    else if (event.key === 'ArrowRight') stepGallery(id, 1);
    else return;
    event.preventDefault();
  });

  const stage = root.querySelector<HTMLElement>('[data-gallery-stage]');
  let press: { x: number; y: number; pointerId: number } | null = null;
  stage?.addEventListener('pointerdown', (event) => {
    hold('press', event.pointerType === 'touch');
    press =
      event.pointerType === 'touch'
        ? { x: event.clientX, y: event.clientY, pointerId: event.pointerId }
        : null;
  });
  stage?.addEventListener('pointercancel', () => {
    hold('press', false);
    press = null;
  });
  stage?.addEventListener('pointerup', (event) => {
    hold('press', false);
    if (!press || event.pointerId !== press.pointerId) return;
    const dx = event.clientX - press.x;
    const dy = event.clientY - press.y;
    press = null;
    if (Math.abs(dx) >= SWIPE_DISTANCE && Math.abs(dx) > Math.abs(dy)) stepGallery(id, dx < 0 ? 1 : -1);
  });
}

function openGallery(trigger: HTMLElement, id: string): void {
  const dialog = document.querySelector(`[data-gallery-modal="${CSS.escape(id)}"]`)?.closest('dialog');
  if (!dialog) return;
  if (trigger.dataset.galleryIndex !== undefined) setGalleryIndex(id, Number(trigger.dataset.galleryIndex));
  openModal(dialog.id, trigger);
}

export function initGalleryModals(): void {
  document.querySelectorAll<HTMLElement>('[data-gallery-modal]').forEach(setUpModal);
  if (delegated) return;
  delegated = true;

  document.addEventListener('click', (event) => {
    if (!(event.target instanceof Element)) return;
    const trigger = event.target.closest<HTMLElement>('[data-gallery-open]');
    const id = trigger?.dataset.galleryOpen;
    if (trigger && id) openGallery(trigger, id);
  });
}
