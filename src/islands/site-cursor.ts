/**
 * Site cursor island: moves the red circle of components/ui/SiteCursor.astro.
 *
 * - Replaces the native pointer (html[data-own-cursor] hides it).
 * - Follows mouse and pen on hover devices only, easing towards the pointer so it trails slightly
 *   behind (it follows exactly under reduced motion). Hidden for touch and outside the window.
 * - Scales up with an arrow while something under the pointer asks for one:
 *     [data-circle-cursor] regions   left over the left half and right over the right (data-side). Not
 *                                    while dragging, nor over links, buttons, fields and
 *                                    [data-cursor-ignore].
 * - Becomes a chip holding the text of the [data-cursor-chip="text"] element under the pointer, kept
 *   inside the window's side edges. With data-cursor-chip-plain it has no arrow ("Drag").
 *   Where that element also has data-cursor-hand, the native hand shows and the chip sits under it.
 *   From one text to the next it changes width while the texts slide (at once under reduced motion).
 *   setCursorChip(text | null) does the same for islands that track their own hover (Explore canvas).
 * - Grows slightly over links and anything else to click that has no arrow or chip of its own (data-link).
 * - Shrinks away over [data-cursor-hide] elements (buttons, whose icon or label it would cover: their own hover fill shows where the pointer is).
 * - Scrolling re-checks what is under a still pointer.
 * - Dialogs open in the top layer, so the circle is moved back above each one as it opens.
 */

/** Share of the remaining distance covered per 60Hz frame: lower trails further behind. */
const TRAIL_EASE = 0.35;
const DRAG_THRESHOLD = 5;
/** Closest the chip gets to the sides of the window (px). */
const CHIP_MARGIN = 8;
/** Change from one chip text to the next: ms and easing (--ease-out-expo). */
const CHIP_CHANGE: KeyframeAnimationOptions = { duration: 450, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' };
/** Things to click: the dot grows slightly over them. */
const CLICKABLE = 'a[href], button, summary, label, input:is([type="radio"], [type="file"])';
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

let ownChip: string | null = null;
let refresh: () => void = () => undefined;

/** Turns the cursor into a chip holding this text, or (null) returns it to normal. */
export function setCursorChip(text: string | null): void {
  ownChip = text;
  refresh();
}

function setUp(root: HTMLElement): void {
  if (root.dataset.siteCursorReady) return;
  const chip = root.querySelector<HTMLElement>('[data-site-cursor-chip]');
  const chipText = chip?.querySelector<HTMLElement>('span');
  const label = chip?.querySelector<HTMLElement>('[data-site-cursor-label]');
  const pill = chip?.firstElementChild;
  if (!chip || !chipText || !label || !(pill instanceof HTMLElement)) return;
  root.dataset.siteCursorReady = 'true';
  document.documentElement.setAttribute('data-own-cursor', '');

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
  let chipReach = 0;
  let oldLabel: HTMLElement | null = null;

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
    const max = document.documentElement.clientWidth - chipReach;
    chip.style.translate = `${(Math.max(chipReach, Math.min(max, at.x)) - at.x).toFixed(2)}px`;
    frame = settled ? 0 : requestAnimationFrame(move);
  };
  const follow = (): void => {
    if (frame) return;
    lastTime = 0;
    frame = requestAnimationFrame(move);
  };

  const sideHere = (): CursorSide | null => {
    const region = target?.closest<HTMLElement>('[data-circle-cursor]');
    if (!region || dragging || isInteractive(region, target)) return null;
    return sideAt(region, pointer.x);
  };

  /** Takes the text and arrow the chip shows now out of the flow, over the same spot, so they can slide away. */
  const leaveLabel = (): HTMLElement => {
    const copy = label.cloneNode(true) as HTMLElement;
    const arrow = label.querySelector('svg');
    const copyArrow = copy.querySelector('svg');
    if (arrow && copyArrow)
      copyArrow.style.display = getComputedStyle(arrow).display === 'none' ? 'none' : 'block';
    copy.style.cssText = `position: absolute; left: ${label.offsetLeft}px; top: ${label.offsetTop}px`;
    return copy;
  };

  /** Shows `name` in the chip; from one text to the next, animates its width and slides the texts. */
  const setChip = (name: string, plain: boolean): void => {
    const animate = root.hasAttribute('data-chip') && visible && !reduced.matches;
    const width = pill.offsetWidth;
    const leaving = animate ? leaveLabel() : null;
    [pill, label].forEach((part) => part.getAnimations().forEach((animation) => animation.cancel()));
    oldLabel?.remove();
    oldLabel = leaving;
    root.toggleAttribute('data-chip-plain', plain);
    chipText.textContent = name;
    const newWidth = pill.offsetWidth;
    chipReach = newWidth / 2 + CHIP_MARGIN;
    if (!leaving) return;
    pill.append(leaving);
    pill.animate({ width: [`${width}px`, `${newWidth}px`] }, CHIP_CHANGE);
    label.animate({ translate: ['0 100%', '0 0'], opacity: [0, 1] }, CHIP_CHANGE);
    leaving.animate({ translate: ['0 0', '0 -100%'], opacity: [1, 0] }, CHIP_CHANGE).onfinish = () =>
      leaving.remove();
  };

  refresh = (): void => {
    const holder = ownChip === null ? target?.closest<HTMLElement>('[data-cursor-chip]') : null;
    const name = ownChip ?? holder?.dataset.cursorChip;
    // Without a name the last text stays while the chip shrinks.
    const plain = holder?.hasAttribute('data-cursor-chip-plain') ?? false;
    if (name && (name !== chipText.textContent || plain !== root.hasAttribute('data-chip-plain'))) {
      setChip(name, plain);
      follow();
    }
    if (name) root.toggleAttribute('data-chip-below', holder?.hasAttribute('data-cursor-hand') ?? false);
    root.toggleAttribute('data-chip', Boolean(name));
    const side = sideHere();
    root.toggleAttribute('data-visible', visible && !target?.closest('[data-cursor-hide]'));
    root.toggleAttribute('data-expanded', side !== null);
    root.toggleAttribute('data-link', !name && side === null && Boolean(target?.closest(CLICKABLE)));
    // The old arrow stays while the circle shrinks.
    if (side) root.dataset.side = side;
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
