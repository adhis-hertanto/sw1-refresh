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
 * - The active thumbnail scrolls into view (instantly under reduced motion).
 */
import { getGalleryIndex, setGalleryIndex, stepGallery, watchGallery } from './gallery-state';
import { openModal } from './modal';

const SWIPE_DISTANCE = 40;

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

  const render = (index: number, instant = false): void => {
    slides.forEach((slide, i) => {
      slide.toggleAttribute('data-active', i === index);
      slide.setAttribute('aria-hidden', String(i !== index));
    });
    thumbs.forEach((thumb, i) => {
      thumb.toggleAttribute('data-active', i === index);
      thumb.setAttribute('aria-current', String(i === index));
    });
    scrollThumbIntoView(index, instant);
  };
  watchGallery(id, slides.length, render);
  render(getGalleryIndex(id), true);

  dialog.addEventListener('modal:open', () => scrollThumbIntoView(getGalleryIndex(id), true));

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
    press =
      event.pointerType === 'touch'
        ? { x: event.clientX, y: event.clientY, pointerId: event.pointerId }
        : null;
  });
  stage?.addEventListener('pointercancel', () => {
    press = null;
  });
  stage?.addEventListener('pointerup', (event) => {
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
