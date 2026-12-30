/**
 * Explore canvas island: behaviour for [data-explore-canvas] (see sections/ProjectsExplore.astro).
 *
 * - An infinite canvas: the server renders one tile of cards; this adds aria-hidden copies so
 *   the tile repeats in both directions. Pan state is a raw offset that wraps modulo the tile.
 * - Pan 1:1 by mouse/touch drag (6px threshold; the click that ends a drag is swallowed and the
 *   suppression is reset on every pointerdown) and by the arrow keys (Shift = bigger steps). The wheel
 *   and trackpad do nothing. Let go mid-drag and the canvas glides on, slowing to a stop (not under
 *   reduced motion); pressing it stops the glide, and that press opens no card unless it was nearly still.
 * - Mouse hover: the other cards dim, the hovered card zooms and the red site cursor shows its
 *   title (state lives in data-dim on the canvas, data-active on cards).
 * - Reveal: a card gets data-revealed (CSS scales it up from nothing) once REVEAL_SHARE of it is on
 *   screen both ways, and loses it when it is fully off screen. The state belongs to a place on the
 *   canvas, not an element, because tiles are reused as the canvas wraps.
 * - Mouse drift: the cards ease slightly with the pointer (islands/cursor-drift.ts), held during a drag.
 * - Accessibility: only the real tile is in the tab order and the accessibility tree; copies are
 *   aria-hidden with tabindex -1. The real tile is moved to the copy nearest the focused card so
 *   the focus ring is always on screen, and keyboard focus pans the card into view.
 * - The layout (seeded positions) comes from lib/explore-layout; sizes scale with the viewport.
 */
import { createCursorDrift, DRIFT_BACK, DRIFT_FRONT } from './cursor-drift';
import { setCursorChip } from './site-cursor';
import { designPx } from '@/lib/design-px';
import { whenPageReady } from '@/lib/page-ready';
import { exploreLayout, type ExploreItem, type ExploreLayoutName } from '@/lib/explore-layout';

const DRAG_THRESHOLD = 6;
const MOBILE_MAX_WIDTH = 640;
const DESKTOP_REFERENCE_WIDTH = 1440;
const MIN_SCALE = 0.6;
const KEY_STEP = 120;
const REVEAL_SHARE = 0.3;
/** Cards revealed together start this far apart, up to a cap (ms). */
const REVEAL_STAGGER = 45;
const REVEAL_STAGGER_MAX = 450;
/** Speed at release is measured over the last stretch of the drag (ms); older than that, the hand had stopped. */
const FLICK_WINDOW = 100;
/** Glide: the speed it loses per second (px/s), which sets how long it takes, within limits (ms). */
const GLIDE_RESISTANCE = 900;
const GLIDE_MIN_TIME = 250;
const GLIDE_MAX_TIME = 3000;
/** Below this speed (px/s) cards react to the pointer again. */
const GLIDE_CALM_SPEED = 250;
const FOCUS_INSET = { x: 48, y: 96 };

const ARROWS: Record<string, readonly [number, number]> = {
  ArrowLeft: [1, 0],
  ArrowRight: [-1, 0],
  ArrowUp: [0, 1],
  ArrowDown: [0, -1],
};

const hoverDevice = window.matchMedia('(hover: hover) and (pointer: fine)');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

const mod = (value: number, divisor: number) => ((value % divisor) + divisor) % divisor;

interface Geometry {
  name: ExploreLayoutName;
  scale: number;
  tileWidth: number;
  tileHeight: number;
  overhangX: number;
  overhangY: number;
  columns: number;
  rows: number;
  items: ExploreItem[];
}

function build(root: HTMLElement, primary: HTMLElement, ground: HTMLElement): void {
  const cards = Array.from(primary.querySelectorAll<HTMLElement>('[data-explore-card]'));
  const ratios = cards.map((card) => Number(card.dataset.ratio) || 4 / 3);
  const tiles: HTMLElement[] = [primary];
  let geometry: Geometry | null = null;
  let width = 0;
  let height = 0;
  let ox = 0;
  let oy = 0;
  let frame = 0;

  let drag: { id: number; x: number; y: number; ox: number; oy: number; moved: boolean } | null = null;
  let trail: Array<{ x: number; y: number; time: number }> = [];
  let glide: { vx: number; vy: number; start: number; duration: number; travelled: number } | null = null;
  let suppressClick = false;
  /** The current press stopped a glide. */
  let caught = false;
  let pointer: { x: number; y: number; inside: boolean; fine: boolean } = {
    x: 0,
    y: 0,
    inside: false,
    fine: false,
  };
  let hovered: number | null = null;
  let focused: number | null = null;

  const revealed = new Set<string>();
  const tileCells = new WeakMap<HTMLElement, string>();
  let canReveal = false;

  cards.forEach((card, index) =>
    card.style.setProperty('--drift-reach', String(index % 2 ? DRIFT_BACK : DRIFT_FRONT)),
  );
  const drift = createCursorDrift((x, y) => {
    root.style.setProperty('--drift-x', `${x.toFixed(4)}px`);
    root.style.setProperty('--drift-y', `${y.toFixed(4)}px`);
  });

  /* ---- geometry ---- */

  function measure(): Geometry {
    const name: ExploreLayoutName = width < MOBILE_MAX_WIDTH ? 'mobile' : 'desktop';
    const scale = name === 'mobile' ? 1 : Math.max(width / DESKTOP_REFERENCE_WIDTH, MIN_SCALE);
    const layout = exploreLayout(name, ratios);
    const tileWidth = layout.tileWidth * scale;
    const tileHeight = layout.tileHeight * scale;
    const overhangX = layout.overhangX * scale;
    const overhangY = layout.overhangY * scale;
    return {
      name,
      scale,
      tileWidth,
      tileHeight,
      overhangX,
      overhangY,
      columns: Math.ceil((width + overhangX) / tileWidth) + 1,
      rows: Math.ceil((height + overhangY) / tileHeight) + 1,
      items: layout.items.map((item) => ({
        x: Math.round(item.x * scale),
        y: Math.round(item.y * scale),
        width: Math.round(item.width * scale),
        height: Math.round(item.height * scale),
      })),
    };
  }

  function makeCopy(): HTMLElement {
    const copy = primary.cloneNode(true) as HTMLElement;
    copy.querySelectorAll('[data-active]').forEach((card) => card.removeAttribute('data-active'));
    // Copies made while the appear island is still fading the originals in must not inherit that state.
    copy.querySelectorAll('[data-appear]').forEach((part) => part.removeAttribute('data-appear'));
    copy.querySelectorAll('[data-photo-layer]').forEach((layer) => layer.remove());
    copy.setAttribute('aria-hidden', 'true');
    copy.dataset.exploreCopy = '';
    copy
      .querySelectorAll<HTMLElement>('[data-explore-card]')
      .forEach((card) => card.setAttribute('tabindex', '-1'));
    return copy;
  }

  /** Applies a new geometry: card sizes, tile size and the number of tile copies. */
  function apply(next: Geometry): void {
    const previous = geometry;
    geometry = next;
    primary.style.width = `${next.tileWidth}px`;
    primary.style.height = `${next.tileHeight}px`;
    cards.forEach((card, index) => {
      const item = next.items[index];
      if (!item) return;
      card.style.transform = `translate(${item.x}px, ${item.y}px)`;
      card.style.width = `${item.width}px`;
      card.style.height = `${item.height}px`;
    });

    tiles.slice(1).forEach((tile) => tile.remove());
    tiles.length = 1;
    for (let i = 1; i < next.columns * next.rows; i += 1) {
      const copy = makeCopy();
      root.append(copy);
      tiles.push(copy);
    }

    if (!previous) {
      const start = exploreLayout(next.name, ratios).start;
      ox = start.x * next.scale;
      oy = start.y * next.scale;
    } else {
      ox *= next.tileWidth / previous.tileWidth;
      oy *= next.tileHeight / previous.tileHeight;
    }
  }

  /* ---- rendering ---- */

  /** Slot (column a, row b) of the tile grid whose copy of card `index` is nearest the viewport centre. */
  function nearestSlot(g: Geometry, index: number, tx: number, ty: number): { a: number; b: number } {
    const item = g.items[index];
    if (!item) return { a: 0, b: 0 };
    const a = Math.round((width / 2 - (tx + item.x + item.width / 2)) / g.tileWidth);
    const b = Math.round((height / 2 - (ty + item.y + item.height / 2)) / g.tileHeight);
    return {
      a: Math.min(Math.max(a, -1), g.columns - 2),
      b: Math.min(Math.max(b, -1), g.rows - 2),
    };
  }

  /** Brings every card's data-revealed in line with where its tile now is. */
  function syncReveal(g: Geometry, places: Array<{ tile: HTMLElement; x: number; y: number }>): void {
    const entries = places.map(({ tile, x, y }) => ({
      tile,
      x,
      y,
      cell: `${Math.round((x - ox) / g.tileWidth)},${Math.round((y - oy) / g.tileHeight)}`,
      cards: Array.from(tile.querySelectorAll<HTMLElement>('[data-explore-card]')),
    }));

    const moved = entries.filter(({ tile, cell }) => tileCells.get(tile) !== cell);
    if (moved.length > 0) {
      for (const { tile, cell, cards: tileCards } of moved) {
        tileCells.set(tile, cell);
        tile.setAttribute('data-snap', '');
        tileCards.forEach((card, index) =>
          card.toggleAttribute('data-revealed', revealed.has(`${cell},${index}`)),
        );
      }
      void root.offsetWidth; // applies the snapped state before transitions come back
      for (const { tile } of moved) tile.removeAttribute('data-snap');
    }
    if (!canReveal) return;

    let batch = 0;
    const driftReach = designPx(DRIFT_FRONT);
    for (const { x, y, cell, cards: tileCards } of entries) {
      tileCards.forEach((card, index) => {
        const item = g.items[index];
        if (!item) return;
        const key = `${cell},${index}`;
        const left = x + item.x;
        const top = y + item.y;
        const shownX = Math.min(left + item.width, width) - Math.max(left, 0);
        const shownY = Math.min(top + item.height, height) - Math.max(top, 0);
        if (revealed.has(key)) {
          if (shownX > -driftReach && shownY > -driftReach) return;
          revealed.delete(key);
          card.removeAttribute('data-revealed');
        } else if (shownX > item.width * REVEAL_SHARE && shownY > item.height * REVEAL_SHARE) {
          revealed.add(key);
          const frameEl = card.querySelector<HTMLElement>('[data-explore-frame]');
          if (frameEl)
            frameEl.style.transitionDelay = `${Math.min(batch * REVEAL_STAGGER, REVEAL_STAGGER_MAX)}ms`;
          batch += 1;
          card.setAttribute('data-revealed', '');
        }
      });
    }
  }

  function render(): void {
    frame = 0;
    const g = geometry;
    if (!g) return;
    advanceGlide();
    const tx = mod(ox + g.overhangX, g.tileWidth) - g.overhangX;
    const ty = mod(oy + g.overhangY, g.tileHeight) - g.overhangY;

    const slots: Array<{ a: number; b: number }> = [];
    for (let j = 0; j < g.rows; j += 1) {
      for (let i = 0; i < g.columns; i += 1) slots.push({ a: i - 1, b: j - 1 });
    }
    const wanted = focused === null ? { a: 0, b: 0 } : nearestSlot(g, focused, tx, ty);
    const primarySlot = Math.max(
      0,
      slots.findIndex((slot) => slot.a === wanted.a && slot.b === wanted.b),
    );
    const places: Array<{ tile: HTMLElement; x: number; y: number }> = [];
    tiles.forEach((tile, k) => {
      const slot = slots[k === 0 ? primarySlot : k - 1 < primarySlot ? k - 1 : k];
      if (!slot) return;
      const x = tx + slot.a * g.tileWidth;
      const y = ty + slot.b * g.tileHeight;
      tile.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      places.push({ tile, x, y });
    });
    syncReveal(g, places);
    ground.style.backgroundPosition = `${ox}px ${oy}px`;

    if (pointer.inside && pointer.fine && !drag?.moved && isCalm()) syncHover();
    if (glide) schedule();
  }

  function schedule(): void {
    if (!frame) frame = requestAnimationFrame(render);
  }

  /* ---- hover ---- */

  function setHover(index: number | null): void {
    if (index === hovered) return;
    root.querySelectorAll<HTMLElement>('[data-explore-card][data-active]').forEach((card) => {
      card.removeAttribute('data-active');
    });
    hovered = index;
    root.toggleAttribute('data-dim', index !== null);
    if (index === null) {
      setCursorChip(null);
      return;
    }
    root.querySelectorAll<HTMLElement>(`[data-explore-card][data-index="${index}"]`).forEach((card) => {
      card.setAttribute('data-active', '');
    });
    setCursorChip(cards[index]?.dataset.title ?? '');
  }

  function syncHover(): void {
    const under = document
      .elementFromPoint(pointer.x, pointer.y)
      ?.closest<HTMLElement>('[data-explore-card]');
    setHover(under && root.contains(under) ? Number(under.dataset.index) : null);
  }

  /* ---- gliding on after a drag ---- */

  /** Slows down smoothly: the speed at `progress` (0 to 1) is (1 - progress) squared of the speed at release. */
  const isCalm = (): boolean => {
    if (!glide) return true;
    const left = 1 - Math.min(1, (performance.now() - glide.start) / glide.duration);
    return Math.hypot(glide.vx, glide.vy) * left ** 2 < GLIDE_CALM_SPEED;
  };

  function startGlide(now: number): void {
    const first = trail[0];
    const last = trail.at(-1);
    if (reducedMotion.matches || !first || !last || now - last.time > FLICK_WINDOW) return;
    const seconds = (now - first.time) / 1000;
    if (seconds <= 0) return;
    const vx = (last.x - first.x) / seconds;
    const vy = (last.y - first.y) / seconds;
    const time = (Math.hypot(vx, vy) / GLIDE_RESISTANCE) * 1000;
    const duration = Math.min(GLIDE_MAX_TIME, Math.max(GLIDE_MIN_TIME, time));
    glide = { vx, vy, start: now, duration, travelled: 0 };
    schedule();
  }

  function advanceGlide(): void {
    if (!glide) return;
    const { vx, vy, start, duration } = glide;
    const progress = Math.min(1, Math.max(0, (performance.now() - start) / duration));
    const travelled = ((1 - (1 - progress) ** 3) * duration) / 3000;
    ox += vx * (travelled - glide.travelled);
    oy += vy * (travelled - glide.travelled);
    glide = progress < 1 ? { ...glide, travelled } : null;
  }

  /* ---- panning ---- */

  function panBy(dx: number, dy: number): void {
    glide = null;
    ox += dx;
    oy += dy;
    schedule();
  }

  /** Pans so the nearest copy of card `index` sits fully inside the viewport, clear of the chrome. */
  function panIntoView(index: number): void {
    const g = geometry;
    const item = g?.items[index];
    if (!g || !item) return;
    const kx = Math.round((width / 2 - (ox + item.x + item.width / 2)) / g.tileWidth);
    const ky = Math.round((height / 2 - (oy + item.y + item.height / 2)) / g.tileHeight);
    const left = ox + item.x + kx * g.tileWidth;
    const top = oy + item.y + ky * g.tileHeight;
    const insetX = designPx(FOCUS_INSET.x);
    const insetY = designPx(FOCUS_INSET.y);
    let dx = 0;
    let dy = 0;
    if (left < insetX) dx = insetX - left;
    else if (left + item.width > width - insetX) dx = width - insetX - (left + item.width);
    if (top < insetY) dy = insetY - top;
    else if (top + item.height > height - insetY) dy = height - insetY - (top + item.height);
    if (dx || dy) panBy(dx, dy);
  }

  /* ---- events ---- */

  root.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    suppressClick = false;
    caught = !isCalm();
    glide = null;
    trail = [{ x: event.clientX, y: event.clientY, time: event.timeStamp }];
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, ox, oy, moved: false };
  });

  root.addEventListener('pointermove', (event) => {
    pointer = {
      x: event.clientX,
      y: event.clientY,
      inside: true,
      fine: event.pointerType !== 'touch' && hoverDevice.matches,
    };
    if (drag && event.pointerId === drag.id) {
      const now = event.timeStamp;
      trail.push({ x: event.clientX, y: event.clientY, time: now });
      while (trail.length > 2 && now - (trail[0]?.time ?? now) > FLICK_WINDOW) trail.shift();
      const dx = event.clientX - drag.x;
      const dy = event.clientY - drag.y;
      if (!drag.moved && Math.abs(dx) + Math.abs(dy) > DRAG_THRESHOLD) {
        drag.moved = true;
        root.setAttribute('data-dragging', '');
        setHover(null);
        if (event.pointerType !== 'touch') root.setPointerCapture(event.pointerId);
      }
      if (drag.moved) {
        ox = drag.ox + dx;
        oy = drag.oy + dy;
        schedule();
      }
      return;
    }
    if (!pointer.fine) return;
    drift.follow(event.clientX, event.clientY, root.getBoundingClientRect());
    if (isCalm()) syncHover();
  });

  const endDrag = (event: PointerEvent) => {
    if (!drag || event.pointerId !== drag.id) return;
    suppressClick = drag.moved || caught;
    if (drag.moved && event.type === 'pointerup') startGlide(event.timeStamp);
    drag = null;
    root.removeAttribute('data-dragging');
    if (root.hasPointerCapture(event.pointerId)) root.releasePointerCapture(event.pointerId);
    setTimeout(() => {
      suppressClick = false;
    }, 0);
    if (pointer.fine && isCalm()) syncHover();
  };
  root.addEventListener('pointerup', endDrag);
  root.addEventListener('pointercancel', endDrag);

  root.addEventListener('pointerleave', () => {
    pointer.inside = false;
    if (!drag?.moved) setHover(null);
    drift.rest();
  });

  root.addEventListener(
    'click',
    (event) => {
      if (!suppressClick) return;
      event.preventDefault();
      event.stopPropagation();
      suppressClick = false;
    },
    true,
  );

  root.addEventListener('dragstart', (event) => event.preventDefault());

  // Scrolling does not pan; swallowed so that a sideways trackpad swipe does not leave the page.
  root.addEventListener(
    'wheel',
    (event) => {
      if (!event.ctrlKey) event.preventDefault();
    },
    { passive: false },
  );

  root.addEventListener('keydown', (event) => {
    const direction = ARROWS[event.key];
    if (!direction || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    const step = designPx(event.shiftKey ? KEY_STEP * 3 : KEY_STEP);
    panBy(direction[0] * step, direction[1] * step);
  });

  root.addEventListener('focusin', (event) => {
    const card =
      event.target instanceof HTMLElement ? event.target.closest<HTMLElement>('[data-explore-card]') : null;
    if (!card || !tiles[0]?.contains(card)) return;
    if (!card.matches(':focus-visible')) return;
    focused = Number(card.dataset.index);
    panIntoView(focused);
    schedule();
  });

  root.addEventListener('focusout', (event) => {
    if (focused === null || (event.relatedTarget instanceof Node && tiles[0]?.contains(event.relatedTarget)))
      return;
    focused = null;
    schedule();
  });

  void whenPageReady().then(() => {
    canReveal = true;
    schedule();
  });

  new ResizeObserver(() => {
    width = root.clientWidth;
    height = root.clientHeight;
    if (!width || !height) {
      glide = null;
      // Hidden (the Grid view is showing): the cards scale up again when the canvas comes back.
      revealed.clear();
      root
        .querySelectorAll('[data-explore-card][data-revealed]')
        .forEach((card) => card.removeAttribute('data-revealed'));
      setHover(null);
      return;
    }
    const next = measure();
    const changed =
      !geometry ||
      next.name !== geometry.name ||
      next.scale !== geometry.scale ||
      next.columns !== geometry.columns ||
      next.rows !== geometry.rows;
    if (changed) apply(next);
    render();
  }).observe(root);
}

function setUpCanvas(root: HTMLElement): void {
  if (root.dataset.exploreReady) return;
  const primary = root.querySelector<HTMLElement>('[data-explore-tile]');
  const ground = root.querySelector<HTMLElement>('[data-grid-ground]');
  if (!primary || !ground) return;
  root.dataset.exploreReady = 'true';
  build(root, primary, ground);
}

/** Sets up every [data-explore-canvas] on the page. Safe to call more than once. */
export function initExploreCanvas(): void {
  document.querySelectorAll<HTMLElement>('[data-explore-canvas]').forEach(setUpCanvas);
}
