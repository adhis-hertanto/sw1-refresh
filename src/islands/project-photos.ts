/**
 * Project photos island: while the mouse is over a project card, its picture steps through the other
 * photos of that case study. Each one opens over the last through a square that grows from the centre;
 * when the pointer leaves, the square closes again and the card's own picture is back.
 *
 * Markup: [data-project-photos] on the picture frame (positioned, overflow hidden) inside the card's
 * link, holding a JSON list of photo URLs. Listens on the document, so copies of a card made later (the
 * Explore canvas) work too. Photos load on hover only, one ahead. Mouse and pen only. Under
 * reduced motion the photos cross-fade instead.
 */

/** Pause before the first change, so crossing a card on the way elsewhere does nothing (ms). */
const FIRST_DELAY = 150;
/** How long each photo stays once it is fully open (ms). */
const HOLD = 900;
const OPEN = 800;
const CLOSE = 500;
const EASE = 'cubic-bezier(0.77, 0, 0.175, 1)'; // --ease-mask
const CLOSED = 'inset(50%)';

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

interface Run {
  card: Element;
  stop: () => void;
}

function readPhotos(frame: HTMLElement): string[] {
  const list: unknown = JSON.parse(frame.dataset.projectPhotos || '[]');
  return Array.isArray(list) ? list.filter((item): item is string => typeof item === 'string') : [];
}

function makeLayer(src: string): HTMLImageElement {
  const layer = new Image();
  layer.src = src;
  layer.alt = '';
  layer.draggable = false;
  layer.dataset.photoLayer = '';
  layer.className = 'pointer-events-none absolute inset-0 size-full object-cover';
  return layer;
}

function start(card: Element, frame: HTMLElement, photos: string[]): Run {
  const own = frame.querySelector('img')?.currentSrc;
  const loop = own ? [...photos, own] : photos;
  let stopped = false;
  let timer = 0;

  /** A square (whatever the frame's shape) just large enough to cover the frame. */
  const opened = (): string =>
    `inset(calc(50% - ${Math.ceil(Math.max(frame.offsetWidth, frame.offsetHeight) / 2)}px))`;

  const show = async (index: number, layer: HTMLImageElement): Promise<void> => {
    const nextIndex = (index + 1) % loop.length;
    try {
      await layer.decode();
    } catch {
      // A photo that fails to load is skipped, after a pause so a dead connection is not hammered.
      if (!stopped) timer = window.setTimeout(() => step(nextIndex), HOLD);
      return;
    }
    if (stopped) return;
    const under = Array.from(frame.querySelectorAll('[data-photo-layer]'));
    frame.append(layer);
    const opening = layer.animate(reduced.matches ? { opacity: [0, 1] } : { clipPath: [CLOSED, opened()] }, {
      duration: OPEN,
      easing: EASE,
    });
    const next = makeLayer(loop[nextIndex] ?? '');
    opening.onfinish = () => {
      if (stopped) return;
      under.forEach((old) => old.remove());
      timer = window.setTimeout(() => void show(nextIndex, next), HOLD);
    };
  };
  const step = (index: number): void => void show(index, makeLayer(loop[index] ?? ''));

  const first = makeLayer(loop[0] ?? '');
  timer = window.setTimeout(() => void show(0, first), FIRST_DELAY);

  return {
    card,
    stop: () => {
      stopped = true;
      window.clearTimeout(timer);
      for (const layer of frame.querySelectorAll<HTMLElement>('[data-photo-layer]')) {
        const { clipPath, opacity } = getComputedStyle(layer);
        const closing = layer.animate(
          reduced.matches
            ? { opacity: [Number(opacity), 0] }
            : { clipPath: [clipPath === 'none' ? opened() : clipPath, CLOSED] },
          { duration: CLOSE, easing: EASE, fill: 'forwards' },
        );
        closing.onfinish = () => layer.remove();
      }
    },
  };
}

let ready = false;

export function initProjectPhotos(): void {
  if (ready) return;
  ready = true;
  let run: Run | null = null;

  const enter = (target: EventTarget | null): void => {
    const card = target instanceof Element ? target.closest('a') : null;
    if (run && run.card === card) return;
    run?.stop();
    run = null;
    const frame = card?.querySelector<HTMLElement>('[data-project-photos]');
    if (!card || !frame) return;
    const photos = readPhotos(frame);
    if (photos.length > 0) run = start(card, frame, photos);
  };

  document.addEventListener(
    'pointerover',
    (event) => enter(event.pointerType === 'touch' ? null : event.target),
    { passive: true },
  );
  document.documentElement.addEventListener('pointerleave', () => enter(null));
}
