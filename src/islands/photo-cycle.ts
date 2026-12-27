/**
 * Photo cycle island: a picture that changes by itself. Every few seconds the next photo opens over the last
 * through a square-cornered mask that grows from the centre, as on the project cards (project-photos.ts), and
 * after the last one the first is back.
 *
 * Markup: [data-photo-cycle] on the picture frame (positioned, overflow hidden) around the first photo, holding
 * a JSON list of the URLs of the others. They are decorative, load one ahead, and only once the frame has been
 * on screen. It waits while the frame is off screen or the tab is hidden. Under reduced motion the first
 * photo stays. Idempotent.
 */

/** How long each photo stays once it is fully open (ms). */
const HOLD = 3500;
const OPEN = 1000;
const EASE = 'cubic-bezier(0.45, 0, 0.35, 1)'; // --ease-open

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

function makeLayer(src: string): HTMLImageElement {
  const layer = new Image();
  layer.src = src;
  layer.alt = '';
  layer.draggable = false;
  layer.dataset.photoLayer = '';
  layer.className = 'pointer-events-none absolute inset-0 size-full object-cover';
  return layer;
}

function setUp(frame: HTMLElement): void {
  if (frame.dataset.photoCycleReady) return;
  frame.dataset.photoCycleReady = 'true';
  const list: unknown = JSON.parse(frame.dataset.photoCycle || '[]');
  const photos = Array.isArray(list) ? list.filter((item): item is string => typeof item === 'string') : [];
  const own = frame.querySelector('img');
  if (!own || photos.length === 0) return;

  /** Position in the round: 0 is the frame's own photo. */
  let index = 0;
  let timer = 0;
  let visible = false;
  let opening = false;
  let next: HTMLImageElement | null = null;

  const load = (): HTMLImageElement => {
    const target = (index + 1) % (photos.length + 1);
    return makeLayer(photos[target - 1] ?? own.currentSrc);
  };
  const schedule = (): void => {
    window.clearTimeout(timer);
    if (!visible || document.hidden || opening || reduced.matches) return;
    next ??= load();
    timer = window.setTimeout(() => void change(), HOLD);
  };
  const change = async (): Promise<void> => {
    const layer = next;
    if (!layer || opening) return;
    opening = true;
    next = null;
    index = (index + 1) % (photos.length + 1);
    try {
      await layer.decode();
      const under = Array.from(frame.querySelectorAll('[data-photo-layer]'));
      frame.append(layer);
      await layer.animate({ clipPath: ['inset(50%)', 'inset(0%)'] }, { duration: OPEN, easing: EASE })
        .finished;
      under.forEach((old) => old.remove());
    } catch {
      // A photo that fails to load is skipped.
    }
    opening = false;
    schedule();
  };

  new IntersectionObserver(
    ([entry]) => {
      visible = entry?.isIntersecting ?? false;
      schedule();
    },
    { threshold: 0.5 },
  ).observe(frame);
  document.addEventListener('visibilitychange', schedule);
  reduced.addEventListener('change', schedule);
}

export function initPhotoCycles(): void {
  document.querySelectorAll<HTMLElement>('[data-photo-cycle]').forEach(setUp);
}
