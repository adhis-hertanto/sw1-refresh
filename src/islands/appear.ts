/**
 * Appear island: the on-scroll entrance of every content block on the site.
 *
 * Nothing is marked up by hand. The island walks <main> and the footer, finds the content blocks
 * and tags each with `data-appear` (the CSS in styles/global.css hides tagged elements, but only
 * when motion is allowed, so without JavaScript or with reduced motion everything stays visible):
 *   words  A text block (heading, paragraph, list item, label, caption ...). Its words are wrapped
 *          in .appear-word > .appear-word-in and rise and fade in one after another. The element
 *          itself is never moved or faded, so scripted or scroll-driven motion on it keeps working.
 *   block  Media frames, buttons, form fields and text holding an icon: they rise one step and fade
 *          in as one piece.
 *   fade   Full-bleed media (the Image `fill` frames), rules and icons: they only fade, so no gap
 *          opens at an edge and nothing travels over its neighbours.
 * Containers (cards, rows, sections, stage panels) are never tagged themselves, only their parts,
 * so a transform or opacity driven by an island or a scroll-driven animation on a container always
 * composes with the entrance of what is inside it.
 *
 * Blocks that enter together are ordered by section, then headings and eyebrows, then body text,
 * then everything else, and queued with a gap between them (start at least 150ms after entering,
 * wait capped at 900ms). When an entrance is over the markers are removed and the words are joined
 * back into plain text.
 *
 * Text laid out by a flex or grid parent keeps its layout: each run of words is wrapped in an
 * `.appear-run` span (itself the flex item), which is removed again with the words.
 *
 * Hooks in the markup (all optional):
 *   data-appear-media="fill|flow"  The Image/Placeholder frame (fill: absolute cover frame, fades only).
 *   data-appear-block              Treat the element as one piece (Button, FormField, Chip).
 *   data-appear-lead               Text that leads its group like a heading (Eyebrow).
 *   data-appear-skip               Leave the element and everything in it alone (text that a script
 *                                  rewrites, decorative overlays, cursors).
 * Dialogs, [hidden] elements, the menu and form controls are never touched.
 *
 * Waits for the page to be revealed (lib/page-ready.ts: after the view transition) and, on Home,
 * for the splash to start sliding away. Idempotent.
 */
import { whenPageReady } from '@/lib/page-ready';

type Mode = 'words' | 'block' | 'fade';

type Target = HTMLElement | SVGElement;

interface Item {
  el: Target;
  mode: Mode;
  /** 0 headings and eyebrows, 1 body text, 2 everything else. */
  rank: number;
  /** The section (or parent) the element belongs to; items entering together are grouped by it. */
  group: Element;
}

const DURATION = 1000;
const WORD_STEP = 35;
const WORD_SPREAD = 500;
const BLOCK_GAP = 90;
const START_DELAY = 100;
const MAX_WAIT = 700;
const CLEAN_UP_AFTER = 150;
const ROOT_MARGIN = '0px 0px -8% 0px';

/** Arriving from an expanded card, the hero image is already on screen (islands/card-expand.ts). */
const ARRIVED = '[data-hero-media]';

const SKIP =
  '[data-appear-skip], [hidden], dialog, [role="dialog"], [data-menu], script, style, template, noscript, input, select, textarea, option';
const PIECE = '[data-appear-block]';
const MEDIA = '[data-appear-media]';
const RAW_MEDIA = 'img, picture, video, canvas, iframe';
/** Descendants that make an element a container rather than a run of text. */
const BLOCKISH =
  'div, section, article, aside, nav, header, footer, ul, ol, li, p, h1, h2, h3, h4, h5, h6, figure, form, table, dl, dt, dd, blockquote, address, details, summary, hr, button, ' +
  `${RAW_MEDIA}, ${MEDIA}, ${PIECE}`;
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

/** Classifies one element: how it appears, or null when it is a container to look inside. */
function classify(el: Target): Mode | null {
  if (el.matches(MEDIA)) return (el as HTMLElement).dataset.appearMedia === 'fill' ? 'fade' : 'block';
  if (el.matches(PIECE)) return 'block';
  // Media, rules and icons (alone, or the shape around them) only fade, so nothing travels over its neighbours.
  if (el.matches(`${RAW_MEDIA}, hr, svg`) || isIconHolder(el)) return 'fade';
  const text = hasOwnText(el) || (TEXT_TAGS.has(el.tagName) && /\S/.test(el.textContent ?? ''));
  if (!text || el.querySelector(BLOCKISH)) return null;
  // An icon sitting loose in the text (Learn more, arrow) goes with it as one piece. Icons inside their
  // own holder (a circle with a plus) are blocks of their own: look inside instead.
  const icons = Array.from(el.querySelectorAll('svg'));
  if (icons.some((icon) => !isIconHolder(icon.parentElement as Element))) return 'block';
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
      rank: lead ? 0 : mode === 'words' ? 1 : 2,
      group: child.closest('section') ?? child.parentElement ?? child,
    });
  }
}

/** Wraps every word of the element's text (inline children kept) and returns the outer word spans. */
function split(el: Target): HTMLElement[] {
  const words: HTMLElement[] = [];
  const texts: Text[] = [];
  const walk = (node: Node): void => {
    for (const child of Array.from(node.childNodes)) {
      if (child.nodeType === Node.TEXT_NODE) {
        if (/\S/.test(child.nodeValue ?? '')) texts.push(child as Text);
      } else if (child.nodeType === Node.ELEMENT_NODE) {
        walk(child);
      }
    }
  };
  walk(el);
  for (const text of texts) {
    const fragment = document.createDocumentFragment();
    const parent = text.parentElement;
    const inFlow = parent !== null && /flex|grid/.test(getComputedStyle(parent).display);
    const target: DocumentFragment | HTMLElement = inFlow ? document.createElement('span') : fragment;
    if (inFlow) {
      (target as HTMLElement).className = 'appear-run';
      fragment.append(target);
    }
    for (const part of (text.nodeValue ?? '').split(/(\s+)/)) {
      if (!part) continue;
      if (/^\s+$/.test(part)) {
        target.append(document.createTextNode(part));
        continue;
      }
      const outer = document.createElement('span');
      const inner = document.createElement('span');
      outer.className = 'appear-word';
      inner.className = 'appear-word-in';
      inner.textContent = part;
      outer.append(inner);
      target.append(outer);
      words.push(outer);
    }
    text.replaceWith(fragment);
  }
  return words;
}

/** Joins the words back into plain text nodes. */
function unsplit(el: Target): void {
  for (const word of Array.from(el.querySelectorAll('.appear-word'))) {
    word.replaceWith(...Array.from(word.firstChild?.childNodes ?? []));
  }
  for (const run of Array.from(el.querySelectorAll('.appear-run')))
    run.replaceWith(...Array.from(run.childNodes));
  el.normalize();
}

const before = (a: Element, b: Element): number =>
  a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;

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
    for (const area of document.querySelectorAll('main, body > footer')) collect(area, items);
    for (const item of items) {
      if (arrived && item.el.closest(ARRIVED)) continue;
      if (item.mode === 'words') {
        if (split(item.el).length === 0) continue;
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

  let nextSlot = 0;
  const pending = new Set<Item>(byElement.values());

  const play = (item: Item, now: number): void => {
    const { el, mode } = item;
    pending.delete(item);
    observer.unobserve(el);
    const delay = Math.round(Math.min(Math.max(nextSlot - now, START_DELAY), MAX_WAIT));
    let end = delay + DURATION;
    let gap = BLOCK_GAP;
    if (mode === 'words') {
      const words = Array.from(el.querySelectorAll<HTMLElement>('.appear-word'));
      const step = Math.min(WORD_STEP, WORD_SPREAD / Math.max(words.length - 1, 1));
      const spread = Math.round(step * (words.length - 1));
      words.forEach((word, index) =>
        word.style.setProperty('--appear-delay', `${Math.round(delay + index * step)}ms`),
      );
      end += spread;
      gap += Math.round(spread * (item.rank === 0 ? 0.5 : 0.25));
    } else {
      el.style.setProperty('--appear-delay', `${delay}ms`);
    }
    nextSlot = now + delay + gap;
    el.classList.add('is-appearing');
    window.setTimeout(() => {
      if (mode === 'words') unsplit(el);
      el.removeAttribute('data-appear');
      el.classList.remove('is-appearing');
      el.style.removeProperty('--appear-delay');
      if (el.getAttribute('style') === '') el.removeAttribute('style');
    }, end + CLEAN_UP_AFTER);
  };

  const playAll = (batch: Item[]): void => {
    const now = performance.now();
    batch
      .sort((a, b) =>
        a.group !== b.group ? before(a.group, b.group) : a.rank - b.rank || before(a.el, b.el),
      )
      .forEach((item) => play(item, now));
  };

  const observer = new IntersectionObserver(
    (entries) => {
      const batch: Item[] = [];
      for (const entry of entries) {
        const item = byElement.get(entry.target);
        if (entry.isIntersecting && item && pending.has(item)) batch.push(item);
      }
      if (batch.length) playAll(batch);
    },
    { rootMargin: ROOT_MARGIN },
  );

  /**
   * The observer's margin keeps blocks from starting at the very bottom edge, so a block that sits
   * in the last strip of the page could never start. At the end of the page, start what is in view.
   */
  let frame = 0;
  const flushAtEnd = (): void => {
    frame = 0;
    if (pending.size === 0) return;
    if (window.scrollY + window.innerHeight < document.documentElement.scrollHeight - 4) return;
    const batch = Array.from(pending).filter((item) => {
      const rect = item.el.getBoundingClientRect();
      return rect.height > 0 && rect.bottom > 0 && rect.top < window.innerHeight;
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
        rect.left < window.innerWidth
      );
    });
    if (batch.length) playAll(batch);
  };

  const start = (): void => {
    playFirstScreen();
    byElement.forEach((item, el) => {
      if (pending.has(item)) observer.observe(el);
    });
    window.addEventListener('scroll', queueFlush, { passive: true });
    window.addEventListener('resize', queueFlush);
    queueFlush();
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
