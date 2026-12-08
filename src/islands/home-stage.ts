/**
 * Home stage island: the scroll-driven hero and floating project cards (see
 * components/ui/PinStage.astro and the Home sections).
 *
 * Active only in "stage mode" (>= 1024px wide, no reduced-motion preference; below that, or with
 * reduced motion, the page keeps its static layout and this script touches nothing). The stage
 * is pinned with CSS `position: sticky`; this script only reads the scroll position and writes
 * styles. With t = scrolled / viewport height (0 to 1 over the first viewport of scroll):
 *   t 0 - 0.4    hero image box eases from full-bleed to an inset frame
 *   t 0.4 - 0.85 inset frame eases to a small square (held to t = 1)
 *   t 0 - 0.15   hero H1 fades out
 *   t 0.65 - 0.95 intro copy fades in and rises 20px (inert until it is mostly visible)
 * Cards sit at top = y x viewport height in a 5-column field. Each moves by
 *   x: -mx x 50 x d              y: -(scrolled - H) x k - my x 36 x d
 * where k is the column's scroll parallax and d its cursor depth; mx, my are the mouse position
 * as -0.5..0.5 of the window. Cursor movement is smoothed (the prototype snapped); touch has
 * no cursor parallax.
 *
 * Markup contract: [data-pin-stage] > [data-pin-wrap] > [data-pin] holding [data-stage-hero]
 * (with [data-stage-title]) and [data-stage-copy]; cards are [data-stage-card] with data-x,
 * data-y, data-k, data-d. Idempotent; handles breakpoint changes in both directions.
 */

const STAGE_QUERY = '(min-width: 64rem) and (prefers-reduced-motion: no-preference)';

/** Hero frame keyframes, as shares of the stage (inset) and a fixed square (see sizes()). */
const INSET = { x: 0.16, y: 0.045, w: 0.68, h: 0.91 };
const SQUARE_TOP = 0.24;
const PHASE_ONE_END = 0.4;
const PHASE_TWO_END = 0.85;
const COPY_FADE_START = 0.65;
const COPY_FADE_LENGTH = 0.3;
const TITLE_FADE_LENGTH = 0.15;
const COPY_RISE = 20;
const COLUMN_B = 0.16;
const COLUMN_C = 0.74;
const CURSOR_X = 50;
const CURSOR_Y = 36;
const CURSOR_SMOOTHING = 0.12;

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

const clamp = (value: number, min = 0, max = 1): number => Math.min(max, Math.max(min, value));
const lerp = (a: number, b: number, u: number): number => a + (b - a) * u;
const ease = (x: number): number => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2);
const lerpRect = (a: Rect, b: Rect, u: number): Rect => ({
  x: lerp(a.x, b.x, u),
  y: lerp(a.y, b.y, u),
  w: lerp(a.w, b.w, u),
  h: lerp(a.h, b.h, u),
});

/** Resolves a CSS length expression (e.g. a fluid token) to pixels by measuring a probe. */
function measure(host: HTMLElement, length: string): number {
  const probe = document.createElement('div');
  probe.style.cssText = `position:absolute;visibility:hidden;height:0;width:${length}`;
  host.append(probe);
  const width = probe.getBoundingClientRect().width;
  probe.remove();
  return width;
}

function setUpStage(outer: HTMLElement): void {
  if (outer.dataset.stageReady) return;
  const hero = outer.querySelector<HTMLElement>('[data-stage-hero]');
  const title = outer.querySelector<HTMLElement>('[data-stage-title]');
  const copy = outer.querySelector<HTMLElement>('[data-stage-copy]');
  const cards = Array.from(outer.querySelectorAll<HTMLElement>('[data-stage-card]'));
  const field = cards[0]?.parentElement ?? null;
  if (!hero || !title || !copy) return;
  outer.dataset.stageReady = 'true';

  const media = window.matchMedia(STAGE_QUERY);
  const pointer = { x: 0, y: 0, targetX: 0, targetY: 0 };
  let live = false;
  let frame = 0;
  let viewportHeight = 0;
  let stageWidth = 0;
  let squareSize = 0;
  let squareGap = 0;
  let copyWidth = 0;

  const dimensions = (): void => {
    viewportHeight = window.innerHeight;
    stageWidth = outer.clientWidth;
    squareSize = measure(outer, 'var(--size-hero-square)');
    squareGap = measure(outer, 'var(--spacing-md)');
    // The intro copy must clear the inner card columns: B (left edge at B + thumb) and C (left edge at C).
    const thumb = measure(outer, 'var(--size-project-thumb)');
    const clearance = measure(outer, 'var(--spacing-sm)');
    const half = Math.min(stageWidth * (0.5 - COLUMN_B) - thumb, stageWidth * (COLUMN_C - 0.5)) - clearance;
    copyWidth = 2 * half;
    for (const card of cards) {
      card.style.left = `${card.dataset.x}%`;
      card.style.top = `${Math.round(Number(card.dataset.y) * viewportHeight)}px`;
    }
  };

  const render = (): void => {
    const scrolled = Math.max(0, -outer.getBoundingClientRect().top);
    const t = clamp(scrolled / viewportHeight);
    const full: Rect = { x: 0, y: 0, w: stageWidth, h: viewportHeight };
    const inset: Rect = {
      x: INSET.x * stageWidth,
      y: INSET.y * viewportHeight,
      w: INSET.w * stageWidth,
      h: INSET.h * viewportHeight,
    };
    const squareY = Math.round(SQUARE_TOP * viewportHeight);
    const square: Rect = { x: stageWidth / 2 - squareSize / 2, y: squareY, w: squareSize, h: squareSize };

    let rect = lerpRect(full, inset, ease(clamp(t / PHASE_ONE_END)));
    const phaseTwo = ease(clamp((t - PHASE_ONE_END) / (PHASE_TWO_END - PHASE_ONE_END)));
    if (phaseTwo > 0) rect = lerpRect(inset, square, phaseTwo);
    hero.style.left = `${Math.round(rect.x)}px`;
    hero.style.top = `${Math.round(rect.y)}px`;
    hero.style.width = `${Math.round(rect.w)}px`;
    hero.style.height = `${Math.round(rect.h)}px`;

    title.style.opacity = (1 - clamp(t / TITLE_FADE_LENGTH)).toFixed(3);

    const copyOpacity = ease(clamp((t - COPY_FADE_START) / COPY_FADE_LENGTH));
    copy.style.top = `${squareY + squareSize + squareGap}px`;
    copy.style.maxWidth = `${Math.round(copyWidth)}px`;
    copy.style.opacity = copyOpacity.toFixed(3);
    copy.style.transform = `translateY(${Math.round((1 - copyOpacity) * COPY_RISE)}px)`;
    copy.inert = copyOpacity <= 0.5;

    for (const card of cards) {
      const k = Number(card.dataset.k);
      const d = Number(card.dataset.d);
      const tx = Math.round(-pointer.x * CURSOR_X * d);
      const ty = Math.round(-(scrolled - viewportHeight) * k - pointer.y * CURSOR_Y * d);
      card.style.transform = `translate3d(${tx}px, ${ty}px, 0)`;
    }
    if (field) field.style.visibility = 'visible';
  };

  const tick = (): void => {
    frame = 0;
    pointer.x += (pointer.targetX - pointer.x) * CURSOR_SMOOTHING;
    pointer.y += (pointer.targetY - pointer.y) * CURSOR_SMOOTHING;
    const settled =
      Math.abs(pointer.targetX - pointer.x) < 0.0005 && Math.abs(pointer.targetY - pointer.y) < 0.0005;
    if (settled) {
      pointer.x = pointer.targetX;
      pointer.y = pointer.targetY;
    }
    render();
    if (!settled) schedule();
  };

  const schedule = (): void => {
    if (live && !frame) frame = requestAnimationFrame(tick);
  };

  const onResize = (): void => {
    dimensions();
    schedule();
  };

  const onPointerMove = (event: PointerEvent): void => {
    if (event.pointerType === 'touch') return;
    pointer.targetX = event.clientX / window.innerWidth - 0.5;
    pointer.targetY = event.clientY / window.innerHeight - 0.5;
    schedule();
  };

  const onPointerLeave = (): void => {
    pointer.targetX = 0;
    pointer.targetY = 0;
    schedule();
  };

  const enable = (): void => {
    if (live) return;
    live = true;
    dimensions();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', onResize);
    outer.addEventListener('pointermove', onPointerMove);
    outer.addEventListener('pointerleave', onPointerLeave);
    render();
  };

  const disable = (): void => {
    if (!live) return;
    live = false;
    cancelAnimationFrame(frame);
    frame = 0;
    window.removeEventListener('scroll', schedule);
    window.removeEventListener('resize', onResize);
    outer.removeEventListener('pointermove', onPointerMove);
    outer.removeEventListener('pointerleave', onPointerLeave);
    pointer.x = pointer.y = pointer.targetX = pointer.targetY = 0;
    for (const el of [hero, title, copy]) el.removeAttribute('style');
    copy.inert = false;
    for (const card of cards) {
      for (const property of ['left', 'top', 'transform']) card.style.removeProperty(property);
    }
    field?.style.removeProperty('visibility');
  };

  const sync = (): void => (media.matches ? enable() : disable());
  media.addEventListener('change', sync);
  sync();
}

export function initHomeStage(): void {
  document.querySelectorAll<HTMLElement>('[data-pin-stage]').forEach(setUpStage);
}
