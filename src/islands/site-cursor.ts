/**
 * Site cursor island: moves the red circle of components/ui/SiteCursor.astro.
 *
 * - Follows mouse and pen on hover devices only, easing towards the pointer so it trails slightly
 *   behind (it follows exactly under reduced motion). Hidden for touch and outside the window.
 * - Scales up with a label while something under the pointer asks for one:
 *     [data-circle-cursor] regions   "Prev" over the left half and "Next" over the right, or "Drag"
 *                                    for [data-cursor-drag]. Not while dragging, nor over links,
 *                                    buttons, fields and [data-cursor-ignore].
 *     setCursorLabel(text | null)    for islands that track their own hover (the Explore canvas).
 * - Scrolling re-checks what is under a still pointer.
 * - Dialogs open in the top layer, so the circle is moved back above each one as it opens.
 */

/** Share of the remaining distance covered per 60Hz frame: lower trails further behind. */
const TRAIL_EASE = 0.2;
const DRAG_THRESHOLD = 5;
const LONG_LABEL = 6;
const INTERACTIVE = 'a[href], button, input, textarea, select, label, [data-cursor-ignore]';

export type CursorSide = 'prev' | 'next';

export const hoverDevice = window.matchMedia('(hover: hover) and (pointer: fine)');

export const sideAt = (region: HTMLElement, clientX: number): CursorSide => {
  const rect = region.getBoundingClientRect();
  return clientX - rect.left < rect.width / 2 ? 'prev' : 'next';
};

export const isInteractive = (region: HTMLElement, target: EventTarget | null): boolean => {
  const hit = target instanceof Element ? target.closest(INTERACTIVE) : null;
  return hit !== null && region.contains(hit);
};

let ownLabel: string | null = null;
let refresh: () => void = () => undefined;

/** Shows the circle at full size with this text, or (null) returns it to normal. */
export function setCursorLabel(text: string | null): void {
  ownLabel = text;
  refresh();
}

function setUp(root: HTMLElement): void {
  if (root.dataset.siteCursorReady) return;
  const label = root.querySelector<HTMLElement>('[data-site-cursor-label]');
  if (!label) return;
  root.dataset.siteCursorReady = 'true';

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const pointer = { x: 0, y: 0 };
  const at = { x: 0, y: 0 };
  let target: Element | null = null;
  let visible = false;
  let press: { x: number; y: number } | null = null;
  let dragging = false;
  let frame = 0;
  let lastTime = 0;
  let scrollFrame = 0;

  const raise = (): void => {
    if (typeof root.showPopover !== 'function') return;
    if (root.matches(':popover-open')) root.hidePopover();
    root.showPopover();
  };

  const move = (time: number): void => {
    const frames = lastTime ? Math.min(4, (time - lastTime) / (1000 / 60)) : 1;
    lastTime = time;
    const share = reduced.matches ? 1 : 1 - (1 - TRAIL_EASE) ** frames;
    at.x += (pointer.x - at.x) * share;
    at.y += (pointer.y - at.y) * share;
    const settled = Math.hypot(pointer.x - at.x, pointer.y - at.y) < 0.1;
    if (settled) Object.assign(at, pointer);
    root.style.transform = `translate3d(${at.x.toFixed(2)}px, ${at.y.toFixed(2)}px, 0)`;
    frame = settled ? 0 : requestAnimationFrame(move);
  };
  const follow = (): void => {
    if (frame) return;
    lastTime = 0;
    frame = requestAnimationFrame(move);
  };

  const labelHere = (): string | null => {
    if (ownLabel !== null) return ownLabel;
    const region = target?.closest<HTMLElement>('[data-circle-cursor]');
    if (!region || dragging || isInteractive(region, target)) return null;
    if (region.hasAttribute('data-cursor-drag')) return 'Drag';
    return sideAt(region, pointer.x) === 'prev' ? 'Prev' : 'Next';
  };

  refresh = (): void => {
    const text = labelHere();
    root.toggleAttribute('data-visible', visible);
    root.toggleAttribute('data-expanded', text !== null);
    // The old text stays while the circle shrinks.
    if (text === null || text === label.textContent) return;
    label.textContent = text;
    label.toggleAttribute('data-long', text.length > LONG_LABEL);
  };

  const hide = (): void => {
    visible = false;
    target = null;
    refresh();
  };

  document.addEventListener(
    'pointermove',
    (event) => {
      if (event.pointerType === 'touch' || !hoverDevice.matches) return;
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      target = event.target instanceof Element ? event.target : null;
      if (!visible) {
        visible = true;
        Object.assign(at, pointer);
      }
      if (press && Math.hypot(pointer.x - press.x, pointer.y - press.y) > DRAG_THRESHOLD) dragging = true;
      refresh();
      follow();
    },
    { capture: true, passive: true },
  );
  document.addEventListener(
    'pointerdown',
    (event) => {
      if (event.pointerType === 'touch') hide();
      else press = { x: event.clientX, y: event.clientY };
    },
    { capture: true, passive: true },
  );
  const release = (): void => {
    press = null;
    dragging = false;
    refresh();
  };
  document.addEventListener('pointerup', release, { capture: true });
  document.addEventListener('pointercancel', release, { capture: true });
  document.documentElement.addEventListener('mouseleave', hide);

  window.addEventListener(
    'scroll',
    () => {
      if (!visible || scrollFrame) return;
      scrollFrame = requestAnimationFrame(() => {
        scrollFrame = 0;
        if (!visible) return;
        target = document.elementFromPoint(pointer.x, pointer.y);
        refresh();
      });
    },
    { passive: true },
  );

  document.addEventListener('modal:open', raise);
  raise();
}

export function initSiteCursor(): void {
  document.querySelectorAll<HTMLElement>('[data-site-cursor]').forEach(setUp);
}
