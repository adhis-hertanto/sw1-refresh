/**
 * Splash island: plays the Home intro (see components/sections/Splash.astro).
 *
 * Only runs when SplashBoot flagged <html data-splash="load"> before first paint (once per
 * browser session, never under prefers-reduced-motion). While it plays the page is locked
 * (global.css) and the header is hidden (Header's splash variants).
 *
 * Timeline (t = 0 at start):
 *   0 - 2600ms   counter eases 0 -> 100 while a white frame is drawn clockwise round the
 *                viewport edge, in step with it. Sizes scale from S = min(frame width, height),
 *                so it behaves the same on a phone as on a desktop.
 *   +120ms       after the counter ends: the number fades out, the SW1 letters fade in
 *   +900ms       fly: frame + letters travel 1s (--ease-fly) onto the header logo slot, turning
 *                from white to red/ink; the red layer fades out; the header pill fades in
 *   +2050ms      overlay removed, flags cleared; the real header logo takes over
 */

const COUNT_MS = 2600;
const MARK_DELAY_MS = 120;
const FLY_DELAY_MS = 900;
const FLY_MS = 1000;
const DONE_DELAY_MS = 2050;
const RED_FADE = { duration: 800, delay: 250 };
const HEADER_FADE = { duration: 500, delay: 450 };
const COLOUR_FADE = { duration: 350, delay: 650 };

/** Frame thickness relative to the frame's short side (logo frame 9.29 of 112.85). */
const BAR_RATIO = 9.29 / 112.85;
/** Counter placement and size relative to S, so the number sits where the logo letters will. */
const COUNTER_RIGHT = 1 - 96.73 / 112.85;
const COUNTER_TOP = 0.115;
const COUNTER_SIZE = 0.205;
const COUNTER_TRACKING = 0.0022;

const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));

/** Ease-in-out quad: accelerates over the first half, decelerates over the second. */
const easeInOut = (e: number): number => (e < 0.5 ? 2 * e * e : 1 - (-2 * e + 2) ** 2 / 2);

export function initSplash(): void {
  const root = document.documentElement;
  const overlay = document.querySelector<HTMLElement>('[data-splash-overlay]');
  if (!overlay || root.dataset.splash !== 'load' || overlay.dataset.splashReady) return;
  overlay.dataset.splashReady = 'true';

  const find = (selector: string): HTMLElement | null => overlay.querySelector<HTMLElement>(selector);
  const background = find('[data-splash-bg]');
  const frame = find('[data-splash-frame]');
  const mark = find('[data-splash-mark]');
  const counter = find('[data-splash-counter]');
  const top = find('[data-splash-bar="top"]');
  const right = find('[data-splash-bar="right"]');
  const bottom = find('[data-splash-bar="bottom"]');
  const left = find('[data-splash-bar="left"]');
  const header = document.querySelector<HTMLElement>('[data-header]');

  const finish = (): void => {
    overlay.remove();
    root.removeAttribute('data-splash');
  };
  if (!background || !frame || !mark || !counter || !top || !right || !bottom || !left || !header) {
    finish();
    return;
  }

  const style = getComputedStyle(overlay);
  const ease = style.getPropertyValue('--ease-fly').trim() || 'ease-in-out';
  const colours = {
    red: style.getPropertyValue('--color-logo-red').trim(),
    ink: style.getPropertyValue('--color-logo-ink').trim(),
    white: style.getPropertyValue('--color-white').trim(),
  };

  const viewport = (): { w: number; h: number } => {
    const rect = overlay.getBoundingClientRect();
    return { w: rect.width, h: rect.height };
  };

  /** Draws the frame clockwise from the top-left: `progress` is the drawn share of the perimeter. */
  const draw = (progress: number): void => {
    const { w, h } = viewport();
    const s = Math.min(w, h);
    const thickness = s * BAR_RATIO;
    frame.style.left = frame.style.top = '0px';
    frame.style.width = `${w}px`;
    frame.style.height = `${h}px`;
    top.style.height = bottom.style.height = `${thickness}px`;
    left.style.width = right.style.width = `${thickness}px`;
    mark.style.width = mark.style.height = `${s}px`;
    counter.style.right = `${Math.round(s * COUNTER_RIGHT)}px`;
    counter.style.top = `${Math.round(s * COUNTER_TOP)}px`;
    counter.style.fontSize = `${Math.round(s * COUNTER_SIZE)}px`;
    counter.style.letterSpacing = `${(-s * COUNTER_TRACKING).toFixed(2)}px`;

    const drawn = progress * (2 * w + 2 * h);
    top.style.width = `${clamp(drawn, 0, w)}px`;
    right.style.height = `${clamp(drawn - w, 0, h)}px`;
    bottom.style.width = `${clamp(drawn - w - h, 0, w)}px`;
    left.style.height = `${clamp(drawn - 2 * w - h, 0, h)}px`;
  };

  const fly = (): void => {
    const slot =
      document.querySelector('[data-header-logo] svg') ?? document.querySelector('[data-header-logo]');
    if (!slot) return;
    const target = slot.getBoundingClientRect();
    const { w, h } = viewport();
    const s0 = Math.min(w, h);
    const t0 = s0 * BAR_RATIO;
    const t1 = target.width * BAR_RATIO;
    const travel = { duration: FLY_MS, easing: ease, fill: 'forwards' } as const;
    const recolour = { ...COLOUR_FADE, easing: 'ease', fill: 'forwards' } as const;

    overlay.style.pointerEvents = 'none';
    // The bars now follow the frame box as it shrinks.
    top.style.width = bottom.style.width = '100%';
    left.style.height = right.style.height = '100%';
    root.dataset.splash = 'fly';

    frame.animate(
      [
        { left: '0px', top: '0px', width: `${w}px`, height: `${h}px` },
        {
          left: `${target.left}px`,
          top: `${target.top}px`,
          width: `${target.width}px`,
          height: `${target.height}px`,
        },
      ],
      travel,
    );
    for (const bar of [top, bottom]) bar.animate([{ height: `${t0}px` }, { height: `${t1}px` }], travel);
    for (const bar of [left, right]) bar.animate([{ width: `${t0}px` }, { width: `${t1}px` }], travel);
    mark.animate(
      [
        { width: `${s0}px`, height: `${s0}px` },
        { width: `${target.width}px`, height: `${target.height}px` },
      ],
      travel,
    );
    for (const bar of [top, right, bottom, left]) {
      bar.animate([{ backgroundColor: colours.white }, { backgroundColor: colours.red }], recolour);
    }
    mark.animate([{ color: colours.white }, { color: colours.ink }], recolour);
    background.animate([{ opacity: 1 }, { opacity: 0 }], { ...RED_FADE, easing: 'ease', fill: 'forwards' });
    header.animate([{ opacity: 0 }, { opacity: 1 }], { ...HEADER_FADE, easing: 'ease', fill: 'backwards' });
  };

  const start = performance.now();
  let progress = 0;
  let running = true;
  draw(0);

  const onResize = (): void => {
    if (running) draw(progress);
  };
  window.addEventListener('resize', onResize);

  const tick = (now: number): void => {
    const elapsed = Math.min(1, (now - start) / COUNT_MS);
    progress = easeInOut(elapsed);
    counter.textContent = `${Math.round(progress * 100)}%`;
    draw(progress);
    if (elapsed < 1) {
      requestAnimationFrame(tick);
      return;
    }
    running = false;
    window.removeEventListener('resize', onResize);
    window.setTimeout(() => {
      counter.style.opacity = '0';
      mark.style.opacity = '1';
    }, MARK_DELAY_MS);
    window.setTimeout(fly, FLY_DELAY_MS);
    window.setTimeout(finish, DONE_DELAY_MS);
  };
  requestAnimationFrame(tick);
}
