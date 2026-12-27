/**
 * Appear island: the on-scroll entrance of every content block on the site.
 *
 * Nothing is marked up by hand. The island walks <main> and the footer, finds the content blocks
 * and tags each with `data-appear` (the CSS in styles/global.css hides tagged elements, but only
 * when motion is allowed, so without JavaScript or with reduced motion everything stays visible):
 *   words  A text block (heading, paragraph, list item, label, caption ...). Its lines are wiped in from
 *          left to right, one after another, with a CSS mask. The element itself is never moved, faded
 *          or split up, so scripted or scroll-driven motion on it keeps working.
 *          Text set in columns is one block, wiped in column by column: browsers do not mask a paragraph
 *          that runs on in the next column. An icon in the text (Back to top, arrow) is wiped in with its line.
 *   reveal Image cards and photos: uncovered by a mask that slides from the bottom edge to the top
 *          while the picture inside settles from slightly larger. Those side by side open together.
 *   block  Logos, buttons, chips and form fields: they rise one step and fade in as one piece.
 *   line   Dividers (hr): drawn from left to right right after the heading they belong to.
 *   fade   Full-bleed media (the Image `fill` frames) and icons: they only fade, so no gap
 *          opens at an edge and nothing travels over its neighbours.
 * Containers (cards, rows, sections, stage panels) are never tagged themselves, only their parts,
 * so a transform or opacity driven by an island or a scroll-driven animation on a container always
 * composes with the entrance of what is inside it.
 *
 * Blocks that enter together are ordered by section, then headings, eyebrows and dividers, then body text
 * and pictures, then everything else, and queued with a gap between them (start at least 150ms after entering,
 * wait capped at 900ms). When an entrance is over the markers and masks are removed.
 *
 * Text on light grounds comes in brand red and turns to its own colour just behind the wipe (`redden`).
 *
 * The footer is covered by the page until the curtain lifts (islands/footer-curtain.ts), so its blocks
 * start when they are uncovered, not when they are inside the viewport.
 *
 * Hooks in the markup (all optional):
 *   data-appear-media="fill|flow|logo"  The Image/Placeholder frame (fill: absolute cover frame, fades only;
 *                                  flow: revealed; logo: rises as one piece).
 *   data-appear-reveal             A card or picture frame revealed as one piece, with all it holds.
 *   data-appear-block              Treat the element as one piece (Button, FormField, Chip).
 *   data-appear-lead               Comes first in its group like a heading (Eyebrow, a testimonial's photo).
 *   data-appear-skip               Leave the element and everything in it alone (text that a script
 *                                  rewrites, decorative overlays, cursors).
 * Dialogs, [hidden] elements, the menu and form controls are never touched.
 *
 * Waits for the page to be revealed (lib/page-ready.ts: after the view transition) and, on Home,
 * for the splash to start sliding away. Idempotent.
 */
import { whenPageReady } from '@/lib/page-ready';

type Mode = 'words' | 'reveal' | 'block' | 'line' | 'fade';

type Target = HTMLElement | SVGElement;

interface Item {
  el: Target;
  mode: Mode;
  /** 0 headings, eyebrows and dividers, 1 body text and pictures, 2 everything else. */
  rank: number;
  /** The section (or parent) the element belongs to; items entering together are grouped by it. */
  group: Element;
}

const DURATION = 1000;
/** Match the animations in styles/global.css; a reveal ends with its picture's zoom. */
const REVEAL_DURATION = 1400;
const LINE_DRAW_DURATION = 1200;
/** One line's wipe, the start of the next one after it, and the most all starts may spread over (ms). */
const LINE_DURATION = 900;
const LINE_STEP = 130;
const LINE_SPREAD = 700;
/** Room around the text for letters that reach out of it, and the softness of the wipe's edge (em). */
const LINE_BLEED = 0.2;
const SOFT_EDGE = 0.6;
/** How long the text's own colour runs behind the wipe (ms), and how softly red turns into it (em). */
const RED_LAG = 120;
const RED_FADE = 1.5;
const BLOCK_GAP = 90;
/** Pictures whose tops are this close (px) are side by side. */
const SAME_ROW = 8;
const START_DELAY = 100;
const MAX_WAIT = 700;
const CLEAN_UP_AFTER = 150;
const ROOT_MARGIN = '0px 0px -8% 0px';
const REVEAL_MARGIN = '0px 0px -12% 0px';

/** Arriving from an expanded card, the hero image is already on screen (islands/card-expand.ts). */
const ARRIVED = '[data-hero-media]';

const SKIP =
  '[data-appear-skip], [hidden], dialog, [role="dialog"], [data-menu], script, style, template, noscript, input, select, textarea, option';
const PIECE = '[data-appear-block]';
const REVEAL = '[data-appear-reveal]';
/** Text that is wiped in as one, whatever it holds or stands in. */
const WORDS = '[data-appear-words]';
const MEDIA = '[data-appear-media]';
const RAW_MEDIA = 'img, picture, video, canvas, iframe';
/** Descendants that make an element a container rather than a run of text. */
const BLOCKISH =
  'div, section, article, aside, nav, header, footer, ul, ol, li, p, h1, h2, h3, h4, h5, h6, figure, form, table, dl, dt, dd, blockquote, address, details, summary, hr, button, ' +
  `${RAW_MEDIA}, ${MEDIA}, ${PIECE}, ${REVEAL}`;
const TEXT_TAGS = new Set([
  'H1',
  'H2',
  'H3',
  'H4',
  'H5',
  'H6',
  'P',
  'LI',
  'DT',
  'DD',
  'BLOCKQUOTE',
  'ADDRESS',
  'FIGCAPTION',
  'SUMMARY',
]);
const LEAD = 'h1, h2, h3, h4, h5, h6, [data-appear-lead]';

const hasOwnText = (el: Element): boolean =>
  Array.from(el.childNodes).some(
    (node) => node.nodeType === Node.TEXT_NODE && /\S/.test(node.nodeValue ?? ''),
  );

/** An element that holds nothing but icons (a circle or square around an arrow, a plus). */
const isIconHolder = (el: Element): boolean =>
  el.children.length > 0 &&
  !hasOwnText(el) &&
  Array.from(el.children).every((child) => child.localName === 'svg');

/** Paragraphs set in more than one column. */
const isColumns = (el: Element): boolean =>
  Number(getComputedStyle(el).columnCount) > 1 &&
  el.children.length > 0 &&
  Array.from(el.children).every(
    (child) => TEXT_TAGS.has(child.tagName) && classify(child as Target) === 'words',
  );

/** Classifies one element: how it appears, or null when it is a container to look inside. */
function classify(el: Target): Mode | null {
  if (el.matches(REVEAL)) return 'reveal';
  if (el.matches(MEDIA)) {
    const kind = (el as HTMLElement).dataset.appearMedia;
    return kind === 'fill' ? 'fade' : kind === 'flow' ? 'reveal' : 'block';
  }
  if (el.matches(PIECE)) return 'block';
  if (el.matches(WORDS) || isColumns(el)) return 'words';
  if (el.matches('hr')) return 'line';
  // Media and icons (alone, or the shape around them) only fade, so nothing travels over its neighbours.
  if (el.matches(`${RAW_MEDIA}, svg`) || isIconHolder(el)) return 'fade';
  const text = hasOwnText(el) || (TEXT_TAGS.has(el.tagName) && /\S/.test(el.textContent ?? ''));
  if (!text || el.querySelector(`${BLOCKISH}, ${WORDS}`)) return null;
  // An icon sitting loose in the text (Back to top, arrow) is wiped in with it. Icons inside their own holder
  // (a circle with a plus) appear by themselves: look inside instead.
  const icons = Array.from(el.querySelectorAll('svg'));
  if (icons.some((icon) => !isIconHolder(icon.parentElement as Element))) return 'words';
  return icons.length > 0 ? null : 'words';
}

function collect(root: Element, items: Item[]): void {
  for (const child of Array.from(root.children)) {
    if (!(child instanceof HTMLElement || child instanceof SVGElement) || child.matches(SKIP)) continue;
    const mode = classify(child);
    if (mode === null) {
      collect(child, items);
      continue;
    }
    const lead = child.closest(LEAD) !== null;
    items.push({
      el: child,
      mode,
      rank: lead || mode === 'line' ? 0 : mode === 'words' || mode === 'reveal' ? 1 : 2,
      group: child.closest('section') ?? child.parentElement ?? child,
    });
  }
}

interface Line {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * The lines of text in an element, relative to its box. An inline element counts as one line: its mask
 * already runs through its line fragments one after another.
 */
function readLines(el: Target, bleed: number): Line[] {
  const box = el.getBoundingClientRect();
  const whole = [{ x: 0, y: -bleed, width: box.width, height: box.height + bleed * 2 }];
  if (!(el instanceof HTMLElement) || getComputedStyle(el).display === 'inline') return whole;
  const rects: DOMRect[] = [];
  const texts = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  while (texts.nextNode()) {
    range.selectNodeContents(texts.currentNode);
    rects.push(...Array.from(range.getClientRects()).filter((rect) => rect.width > 0.5 && rect.height > 0.5));
  }
  if (rects.length === 0) return whole;
  rects.push(...Array.from(el.querySelectorAll('svg'), (icon) => icon.getBoundingClientRect()));

  const style = getComputedStyle(el);
  const columns = Number(style.columnCount) || 1;
  const pitch = (box.width + (parseFloat(style.columnGap) || 0)) / columns;
  const columnOf = (rect: DOMRect): number =>
    columns > 1 ? Math.floor((rect.left - box.left + 1) / pitch) : 0;

  const rows: { column: number; left: number; right: number; top: number; bottom: number }[] = [];
  for (const rect of rects.sort((a, b) => columnOf(a) - columnOf(b) || a.top - b.top)) {
    const column = columnOf(rect);
    const middle = (rect.top + rect.bottom) / 2;
    const row = rows.find((item) => item.column === column && middle > item.top && middle < item.bottom);
    if (row) {
      row.left = Math.min(row.left, rect.left);
      row.right = Math.max(row.right, rect.right);
      row.bottom = Math.max(row.bottom, rect.bottom);
    } else {
      rows.push({ column, left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom });
    }
  }
  // The dot of a bullet-list item stands before its first line: that line's wipe starts at the dot.
  if (rows[0] && el.parentElement?.classList.contains('bullet-list')) rows[0].left = box.left;
  // Lines meet halfway, so none shows a sliver of the next one early. Undo any scaling the element is under. The outer lines reach the edges of the box (underlines, borders).
  const scale = el.offsetWidth > 0 ? box.width / el.offsetWidth || 1 : 1;
  return rows.map((row, index) => {
    const above = rows[index - 1]?.column === row.column ? rows[index - 1] : undefined;
    const below = rows[index + 1]?.column === row.column ? rows[index + 1] : undefined;
    const top = above ? (above.bottom + row.top) / 2 : Math.min(row.top, box.top) - bleed;
    const bottom = below ? (row.bottom + below.top) / 2 : Math.max(row.bottom, box.bottom) + bleed;
    return {
      x: (row.left - box.left) / scale,
      y: (top - box.top) / scale,
      width: (row.right - row.left) / scale,
      height: (bottom - top) / scale,
    };
  });
}

const MASK_PROPERTIES = ['mask-image', 'mask-position', 'mask-size', 'mask-repeat', 'mask-clip'];

const easeInOut = (t: number): number => (t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2);

const RED = 'var(--color-red)';
const RED_PROPERTIES = [
  'background-image',
  'background-size',
  'background-repeat',
  'background-origin',
  'background-clip',
  '-webkit-background-clip',
  '-webkit-text-fill-color',
];

/** Whether a colour is a dark or grey one, as text on white and light grey is (white text stands on dark). */
const probe = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
const isDark = (color: string): boolean => {
  if (!probe) return false;
  probe.fillStyle = color;
  probe.fillRect(0, 0, 1, 1);
  const [red = 255, green = 255, blue = 255] = probe.getImageData(0, 0, 1, 1).data;
  probe.clearRect(0, 0, 1, 1);
  return Math.max(red, green, blue) < 200;
};

/**
 * Lets the text come in red: it is filled with one gradient per line, its own colour then red, that follows the
 * wipe RED_LAG later. Text in columns or in more than one colour changes as a whole instead.
 */
function redden(el: Target, lines: Line[], step: number, size: number, delay: number): void {
  const style = getComputedStyle(el);
  if (!(el instanceof HTMLElement) || !isDark(style.color)) return;
  const total = LINE_DURATION + step * (lines.length - 1) + RED_LAG;
  const plain =
    Number(style.columnCount) > 1 ||
    style.backgroundImage !== 'none' ||
    Array.from(el.querySelectorAll('*')).some((child) => getComputedStyle(child).color !== style.color);
  if (plain) {
    el.animate([{ color: RED }, { color: RED, offset: 0.45 }, {}], {
      duration: total,
      delay,
      fill: 'backwards',
    });
    return;
  }

  const fade = size * RED_FADE;
  const widths = lines.map((line) => line.width + size);
  el.style.setProperty(
    'background-image',
    widths
      .map((width) => `linear-gradient(90deg, currentcolor ${width}px, ${RED} ${width + fade}px)`)
      .join(', '),
  );
  el.style.setProperty(
    'background-size',
    lines.map((line, index) => `${2 * (widths[index] ?? 0) + fade}px ${line.height}px`).join(', '),
  );
  el.style.setProperty('background-repeat', 'no-repeat');
  el.style.setProperty('background-origin', 'border-box');
  el.style.setProperty('-webkit-background-clip', 'text');
  el.style.setProperty('background-clip', 'text');
  el.style.setProperty('-webkit-text-fill-color', 'transparent');
  const frames = Math.ceil(total / 40);
  el.animate(
    Array.from({ length: frames + 1 }, (_, frame) => ({
      backgroundPosition: lines
        .map((line, index) => {
          const time = (frame / frames) * total - index * step - RED_LAG;
          const left = 1 - easeInOut(Math.min(1, Math.max(0, time / LINE_DURATION)));
          return `${(line.x - left * ((widths[index] ?? 0) + fade)).toFixed(1)}px ${line.y.toFixed(1)}px`;
        })
        .join(', '),
    })),
    { duration: total, delay, fill: 'both' },
  );
}

/** Wipes the lines in from left to right, one after another. Returns how long after `delay` the last starts. */
function wipe(el: Target, delay: number): number {
  const size = parseFloat(getComputedStyle(el).fontSize) || 16;
  const bleed = size * LINE_BLEED;
  const lines = readLines(el, bleed);
  const soft = size * SOFT_EDGE;
  const step = Math.min(LINE_STEP, LINE_SPREAD / Math.max(lines.length - 1, 1));
  const spread = step * (lines.length - 1);
  const total = LINE_DURATION + spread;

  // One mask layer per line, each growing in width. All layers are one property, so the staggered
  // easing is written out as evenly spaced keyframes.
  el.style.setProperty('mask-repeat', 'no-repeat');
  el.style.setProperty('mask-clip', 'no-clip');
  el.style.setProperty(
    'mask-image',
    lines.map(() => `linear-gradient(90deg, #000 calc(100% - ${soft}px), transparent)`).join(', '),
  );
  el.style.setProperty('mask-position', lines.map((line) => `${line.x - bleed}px ${line.y}px`).join(', '));
  const frames = Math.ceil(total / 40);
  const keyframes = Array.from({ length: frames + 1 }, (_, frame) => ({
    maskSize: lines
      .map((line, index) => {
        const progress = Math.min(1, Math.max(0, ((frame / frames) * total - index * step) / LINE_DURATION));
        const width = easeInOut(progress) * (line.width + bleed * 2 + soft);
        return `${width.toFixed(1)}px ${line.height.toFixed(1)}px`;
      })
      .join(', '),
  }));
  el.animate(keyframes, { duration: total, delay, fill: 'both' });
  redden(el, lines, step, size, delay);
  return Math.round(spread);
}

/** Ends the wipe: no animation, no mask, no red. */
function unmask(el: Target): void {
  for (const animation of el.getAnimations())
    if (!(animation instanceof CSSAnimation) && !(animation instanceof CSSTransition)) animation.cancel();
  for (const property of [...MASK_PROPERTIES, ...RED_PROPERTIES]) el.style.removeProperty(property);
}

const before = (a: Element, b: Element): number =>
  a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;

/** Page order; pictures of one carousel go from left to right, as an endless one shows its last picture first. */
const inOrder = (a: Element, b: Element): number => {
  const track = a.closest('[data-carousel]');
  return track?.contains(b) ? a.getBoundingClientRect().left - b.getBoundingClientRect().left : before(a, b);
};

let replay: ((areas: Element[]) => void) | null = null;

/** Hides everything in these areas again and reveals it as on arrival (Projects' view switch). */
export function replayAppear(areas: Element[]): void {
  replay?.(areas);
}

function setUp(): void {
  const root = document.documentElement;
  const flagReady = (): void => root.setAttribute('data-appear-ready', '');
  if (
    root.hasAttribute('data-appear-ready') ||
    typeof IntersectionObserver === 'undefined' ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    flagReady();
    return;
  }

  const arrived = root.hasAttribute('data-card-arrival');
  const items: Item[] = [];
  const byElement = new Map<Element, Item>();
  try {
    for (const area of document.querySelectorAll('main, body > [data-curtain]')) collect(area, items);
    for (const item of items) {
      if (arrived && item.el.closest(ARRIVED)) continue;
      if (item.mode === 'words') {
        if (!/\S/.test(item.el.textContent ?? '')) continue;
        item.el.setAttribute('data-appear', 'words');
      } else {
        item.el.setAttribute('data-appear', item.mode);
      }
      byElement.set(item.el, item);
    }
  } finally {
    flagReady();
  }
  if (byElement.size === 0) return;

  /** Still under the page above (footer curtain). */
  const covered = ({ el }: Item): boolean => {
    const cover = el.closest('[data-curtain]')?.previousElementSibling;
    return cover ? cover.getBoundingClientRect().bottom > el.getBoundingClientRect().top + 1 : false;
  };

  let nextSlot = 0;
  const pending = new Set<Item>(byElement.values());
  const timers = new Map<Item, number>();

  /** `rows` holds the delays given so far to the pictures of this batch, by the position of their top. */
  const play = (item: Item, now: number, rows: Map<number, number>): void => {
    const { el, mode } = item;
    pending.delete(item);
    observerFor(item).unobserve(el);
    const top = mode === 'reveal' ? el.getBoundingClientRect().top : null;
    const together =
      top === null ? undefined : Array.from(rows).find(([y]) => Math.abs(y - top) < SAME_ROW)?.[1];
    const delay = together ?? Math.round(Math.min(Math.max(nextSlot - now, START_DELAY), MAX_WAIT));
    if (top !== null) rows.set(top, delay);
    let end = delay + (mode === 'reveal' ? REVEAL_DURATION : mode === 'line' ? LINE_DRAW_DURATION : DURATION);
    let gap = BLOCK_GAP;
    if (mode === 'words') {
      const spread = wipe(el, delay);
      end += spread + RED_LAG;
      gap += Math.round(spread * (item.rank === 0 ? 0.5 : 0.25));
    } else {
      el.style.setProperty('--appear-delay', `${delay}ms`);
    }
    if (together === undefined) nextSlot = now + delay + gap;
    el.classList.add('is-appearing');
    const timer = window.setTimeout(() => {
      timers.delete(item);
      if (mode === 'words') unmask(el);
      el.removeAttribute('data-appear');
      el.classList.remove('is-appearing');
      el.style.removeProperty('--appear-delay');
      if (el.getAttribute('style') === '') el.removeAttribute('style');
    }, end + CLEAN_UP_AFTER);
    timers.set(item, timer);
  };

  const playAll = (batch: Item[]): void => {
    const now = performance.now();
    const rows = new Map<number, number>();
    batch
      .sort((a, b) =>
        a.group !== b.group ? before(a.group, b.group) : a.rank - b.rank || inOrder(a.el, b.el),
      )
      .forEach((item) => play(item, now, rows));
    showRest(batch);
  };

  const onEnter = (entries: IntersectionObserverEntry[]): void => {
    const batch: Item[] = [];
    for (const entry of entries) {
      const item = byElement.get(entry.target);
      if (entry.isIntersecting && item && pending.has(item)) batch.push(item);
    }
    if (batch.length) playAll(batch);
  };
  const observer = new IntersectionObserver(onEnter, { rootMargin: ROOT_MARGIN });
  const revealObserver = new IntersectionObserver(onEnter, { rootMargin: REVEAL_MARGIN });
  const observerFor = (item: Item): IntersectionObserver =>
    item.mode === 'reveal' ? revealObserver : observer;

  /**
   * Pictures of a carousel that are off to the side are simply there once the row has been revealed, and in an
   * endless one ([data-loop]), which moves by itself, so is the text under them.
   */
  const showRest = (batch: Item[]): void => {
    const tracks = new Set(
      batch.filter((item) => item.mode === 'reveal').map((item) => item.el.closest('[data-carousel]')),
    );
    for (const item of Array.from(pending)) {
      const track = item.el.closest('[data-carousel]');
      if (!track || !tracks.has(track)) continue;
      if (item.mode !== 'reveal') {
        const { left, right } = item.el.getBoundingClientRect();
        if (!track.matches('[data-loop]') || (right > 0 && left < window.innerWidth)) continue;
      }
      pending.delete(item);
      observerFor(item).unobserve(item.el);
      item.el.removeAttribute('data-appear');
    }
  };

  /**
   * The observer's margin keeps blocks from starting at the very bottom edge, so a block that sits
   * in the last strip of the page could never start. At the end of the page, start what is in view.
   */
  let frame = 0;
  const flushAtEnd = (): void => {
    frame = 0;
    if (pending.size === 0) return;
    const uncovered = Array.from(pending).filter((item) => {
      if (!item.el.closest('[data-curtain]') || covered(item)) return false;
      const rect = item.el.getBoundingClientRect();
      return rect.height > 0 && rect.top < window.innerHeight;
    });
    if (uncovered.length) playAll(uncovered);
    if (window.scrollY + window.innerHeight < document.documentElement.scrollHeight - 4) return;
    const batch = Array.from(pending).filter((item) => {
      const rect = item.el.getBoundingClientRect();
      return rect.height > 0 && rect.bottom > 0 && rect.top < window.innerHeight && !covered(item);
    });
    if (batch.length) playAll(batch);
  };
  const queueFlush = (): void => {
    if (!frame) frame = requestAnimationFrame(flushAtEnd);
  };

  /**
   * Everything on the first screen starts right away, margin or not: a full-height hero keeps its
   * text near the bottom edge, inside the strip the observer's margin leaves out, and that text
   * should appear on arrival rather than on the first scroll.
   */
  const playFirstScreen = (): void => {
    const batch = Array.from(pending).filter((item) => {
      const rect = item.el.getBoundingClientRect();
      return (
        rect.height > 0 &&
        rect.bottom > 0 &&
        rect.top < window.innerHeight &&
        rect.right > 0 &&
        rect.left < window.innerWidth &&
        !covered(item)
      );
    });
    if (batch.length) playAll(batch);
  };

  const start = (): void => {
    playFirstScreen();
    byElement.forEach((item, el) => {
      if (pending.has(item) && !el.closest('[data-curtain]')) observerFor(item).observe(el);
    });
    window.addEventListener('scroll', queueFlush, { passive: true });
    window.addEventListener('resize', queueFlush);
    queueFlush();

    replay = (areas) => {
      nextSlot = 0;
      for (const [el, item] of byElement) {
        if (!areas.some((area) => area.contains(el))) continue;
        window.clearTimeout(timers.get(item));
        timers.delete(item);
        if (item.mode === 'words') unmask(item.el);
        item.el.classList.remove('is-appearing');
        item.el.style.removeProperty('--appear-delay');
        item.el.setAttribute('data-appear', item.mode);
        pending.add(item);
        observerFor(item).unobserve(el);
        if (!el.closest('[data-curtain]')) observerFor(item).observe(el);
      }
      playFirstScreen();
    };
  };

  // Wait for the view transition that revealed the page, and for the Home splash to be sliding away.
  void whenPageReady().then(() => {
    if (!root.hasAttribute('data-splash') || root.dataset.splash === 'slide') {
      start();
      return;
    }
    const watch = new MutationObserver(() => {
      if (root.hasAttribute('data-splash') && root.dataset.splash !== 'slide') return;
      watch.disconnect();
      start();
    });
    watch.observe(root, { attributes: true, attributeFilter: ['data-splash'] });
  });
}

export function initAppear(): void {
  // After every other island has run (the Explore canvas clones its tile on setup).
  if (document.readyState === 'complete') setUp();
  else document.addEventListener('DOMContentLoaded', setUp, { once: true });
}
