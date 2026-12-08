/**
 * Gallery state: the current image index of one project gallery, shared by every island that
 * shows it (the hero click-through and the gallery modal). Galleries are keyed by id
 * (the project slug), so several can live on one page.
 *
 * - Indexes wrap in both directions.
 * - Listeners are told whenever the index changes.
 * - Every `[data-gallery-counter="<id>"] [data-counter-current]` readout is kept in sync here,
 *   so the islands never format counters themselves.
 */

type Listener = (index: number) => void;

interface Gallery {
  count: number;
  index: number;
  listeners: Set<Listener>;
}

const galleries = new Map<string, Gallery>();

const pad = (n: number): string => String(n).padStart(2, '0');

function ensure(id: string, count: number): Gallery {
  let gallery = galleries.get(id);
  if (!gallery) {
    gallery = { count, index: 0, listeners: new Set() };
    galleries.set(id, gallery);
  }
  return gallery;
}

/** Current index of the gallery (0 when it has not been registered). */
export function getGalleryIndex(id: string): number {
  return galleries.get(id)?.index ?? 0;
}

/** Moves to `index` (wrapped into range) and notifies listeners and counters. */
export function setGalleryIndex(id: string, index: number): void {
  const gallery = galleries.get(id);
  if (!gallery || gallery.count === 0) return;
  const next = ((index % gallery.count) + gallery.count) % gallery.count;
  if (next === gallery.index) return;
  gallery.index = next;
  renderCounters(id, next);
  gallery.listeners.forEach((listener) => listener(next));
}

/** Steps one image: dir -1 = previous, 1 = next. */
export function stepGallery(id: string, dir: -1 | 1): void {
  setGalleryIndex(id, getGalleryIndex(id) + dir);
}

/** Registers a gallery of `count` images (idempotent) and subscribes to index changes. */
export function watchGallery(id: string, count: number, listener: Listener): number {
  const gallery = ensure(id, count);
  gallery.listeners.add(listener);
  return gallery.index;
}

function renderCounters(id: string, index: number): void {
  document
    .querySelectorAll(`[data-gallery-counter="${CSS.escape(id)}"] [data-counter-current]`)
    .forEach((current) => {
      current.textContent = pad(index + 1);
    });
}
