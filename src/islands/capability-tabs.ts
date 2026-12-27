/**
 * Capability tabs island: the showcase that opens the Capabilities page (components/sections/CapabilityTabs.astro).
 *
 * - One capability shows at a time. Its line ([data-cap-progress] in its tab) fills while it is up; when it is
 *   full the next one comes, and after the last the first is back. Choosing one starts from there.
 * - The new photo opens over the last from the centre (`data-cap-opening`, CSS), once it has loaded; the text is
 *   revealed like text that scrolls into view (islands/appear.ts).
 * - The small photo is the next capability, and a click brings it. On touch, a swipe over the large one steps.
 * - The run waits while the section is off screen, the browser tab is hidden or something in it has the
 *   keyboard's focus. Under reduced motion nothing changes by itself.
 * - Tabs follow the usual keys: arrows, Home and End. Without JavaScript they are links to the pages.
 * Idempotent.
 */
import { replayAppear } from './appear';

const SHOW_TIME = 6000;
/** How long a photo that has not loaded may hold up the change (ms). */
const LOAD_LIMIT = 800;
const SWIPE_DISTANCE = 40;

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
const pad = (n: number): string => String(n).padStart(2, '0');

function setUp(root: HTMLElement): void {
  if (root.dataset.capTabsReady) return;
  root.dataset.capTabsReady = 'true';

  const all = (name: string): HTMLElement[] => Array.from(root.querySelectorAll<HTMLElement>(`[${name}]`));
  const tabs = all('data-cap-tab');
  const slides = all('data-slide');
  /** The large photos and the small ones; the small frame is always one ahead. */
  const photos = all('data-cap-photo');
  const previews = all('data-cap-preview');
  const counter = root.querySelector<HTMLElement>('[data-counter-current]');
  const next = root.querySelector<HTMLElement>('[data-cap-next]');
  const frame = root.querySelector<HTMLElement>('[data-cap-frame]');
  const count = tabs.length;
  if (count < 2) return;

  let index = 0;
  let run: Animation | null = null;
  let onScreen = false;
  /** Counts the changes, so a photo that loads late cannot open over a newer one. */
  let turn = 0;

  const wrap = (n: number): number => ((n % count) + count) % count;

  const play = (): void => {
    if (!run) return;
    const waits =
      reduced.matches ||
      !onScreen ||
      document.hidden ||
      (root.querySelector(':focus-visible') ?? null) !== null;
    if (waits) run.pause();
    else if (run.playState === 'paused') run.play();
  };

  const start = (): void => {
    const bar = tabs[index]?.querySelector('[data-cap-progress]');
    if (!bar || reduced.matches) return;
    const mine = bar.animate({ scale: ['0 1', '1 1'] }, { duration: SHOW_TIME, fill: 'forwards' });
    run = mine;
    mine.onfinish = () => {
      if (run === mine) show(index + 1);
    };
    play();
  };

  /** The line leaves at its right end. */
  const stop = (): void => {
    const bar = tabs[index]?.querySelector('[data-cap-progress]');
    const reached = run?.effect?.getComputedTiming().progress ?? 0;
    run?.cancel();
    run = null;
    if (bar && reached > 0)
      bar.animate(
        { scale: [`${reached} 1`, '0 1'], transformOrigin: ['right', 'right'] },
        { duration: 400, easing: 'ease-out' },
      );
  };

  const load = (item: HTMLElement | undefined): Promise<unknown> => {
    if (!item) return Promise.resolve();
    item.hidden = false;
    const image = item.querySelector('img');
    const loaded = image ? image.decode().catch(() => undefined) : Promise.resolve();
    return Promise.race([loaded, new Promise((resolve) => window.setTimeout(resolve, LOAD_LIMIT))]);
  };

  const open = (stack: HTMLElement[], target: number, mine: number): void => {
    void load(stack[target]).then(() => {
      if (mine !== turn) return;
      stack.forEach((item, i) => {
        const was = item.hasAttribute('data-active');
        item.toggleAttribute('data-last', was && i !== target);
        item.toggleAttribute('data-active', i === target);
        item.toggleAttribute('data-cap-opening', i === target && !was && !reduced.matches);
      });
      void load(stack[wrap(target + 1)]);
    });
  };

  const show = (target: number): void => {
    const to = wrap(target);
    stop();
    if (to === index) {
      start();
      return;
    }
    index = to;
    turn += 1;
    tabs.forEach((tab, i) => {
      tab.toggleAttribute('data-active', i === index);
      tab.setAttribute('aria-selected', String(i === index));
      tab.tabIndex = i === index ? 0 : -1;
    });
    slides.forEach((slide, i) => {
      slide.toggleAttribute('data-active', i === index);
      slide.setAttribute('aria-hidden', String(i !== index));
    });
    if (counter) counter.textContent = pad(index + 1);
    const ahead = wrap(index + 1);
    next?.setAttribute('aria-label', `Next: ${tabs[ahead]?.dataset.capTab ?? ''}`);
    open(photos, index, turn);
    open(previews, ahead, turn);
    const slide = slides[index];
    if (slide) replayAppear([slide]);
    start();
  };

  tabs.forEach((tab, i) => {
    tab.tabIndex = i === 0 ? 0 : -1;
    tab.addEventListener('click', (event) => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      show(i);
    });
    tab.addEventListener('pointerenter', () => void load(photos[i]));
    tab.addEventListener('keydown', (event) => {
      const targets: Record<string, number> = {
        ArrowDown: i + 1,
        ArrowRight: i + 1,
        ArrowUp: i - 1,
        ArrowLeft: i - 1,
        Home: 0,
        End: count - 1,
        ' ': i,
      };
      const to = targets[event.key];
      if (to === undefined) return;
      event.preventDefault();
      show(to);
      tabs[wrap(to)]?.focus();
    });
  });
  next?.addEventListener('click', () => show(index + 1));

  let swipe: { x: number; y: number } | null = null;
  frame?.addEventListener('pointerdown', (event) => {
    swipe = event.pointerType === 'mouse' ? null : { x: event.clientX, y: event.clientY };
  });
  frame?.addEventListener('pointerup', (event) => {
    if (!swipe) return;
    const dx = event.clientX - swipe.x;
    const dy = event.clientY - swipe.y;
    swipe = null;
    if (Math.abs(dx) >= SWIPE_DISTANCE && Math.abs(dx) > Math.abs(dy)) show(index + (dx < 0 ? 1 : -1));
  });
  frame?.addEventListener('pointercancel', () => {
    swipe = null;
  });

  root.addEventListener('focusin', play);
  root.addEventListener('focusout', () => requestAnimationFrame(play));
  document.addEventListener('visibilitychange', play);
  new IntersectionObserver(
    ([entry]) => {
      onScreen = entry?.isIntersecting ?? false;
      if (onScreen) {
        void load(photos[wrap(index + 1)]);
        void load(previews[wrap(index + 2)]);
      }
      play();
    },
    { rootMargin: '-25% 0px' },
  ).observe(root);
  start();
}

export function initCapabilityTabs(): void {
  document.querySelectorAll<HTMLElement>('[data-capability-tabs]').forEach(setUp);
}
