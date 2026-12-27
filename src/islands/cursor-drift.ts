/**
 * Cursor drift: the eased "cards move slightly with the mouse" motion shared by Home's projects
 * stage and the Projects Explore canvas. Holds a position from -1 to 1 on each axis (times the window's
 * design scale) and calls `apply`
 * every frame while it eases towards its target.
 */
import { designPx } from '@/lib/design-px';

/** Furthest a card drifts from its place (px in the 1440px design; what `apply` gets is scaled to match): near cards further than far ones, for depth. */
export const DRIFT_FRONT = 36;
export const DRIFT_BACK = 16;
/** Share of the remaining distance covered per 60Hz frame. */
const EASE = 0.08;

const unit = (value: number): number => Math.min(1, Math.max(-1, value));

export interface CursorDrift {
  /** Drift towards a pointer position within this box. */
  follow: (clientX: number, clientY: number, box: DOMRect) => void;
  /** Ease back to rest. */
  rest: () => void;
  /** Stop at once, at rest, without calling `apply`. */
  stop: () => void;
}

export function createCursorDrift(apply: (x: number, y: number) => void): CursorDrift {
  const target = { x: 0, y: 0 };
  const at = { x: 0, y: 0 };
  let frame = 0;
  let lastTime = 0;

  const step = (time: number): void => {
    const frames = lastTime ? Math.min(4, (time - lastTime) / (1000 / 60)) : 1;
    lastTime = time;
    const share = 1 - (1 - EASE) ** frames;
    at.x += (target.x - at.x) * share;
    at.y += (target.y - at.y) * share;
    const settled = Math.hypot(target.x - at.x, target.y - at.y) < 0.002;
    if (settled) Object.assign(at, target);
    const scale = designPx(1);
    apply(at.x * scale, at.y * scale);
    frame = settled ? 0 : requestAnimationFrame(step);
  };
  const to = (x: number, y: number): void => {
    target.x = x;
    target.y = y;
    if (frame) return;
    lastTime = 0;
    frame = requestAnimationFrame(step);
  };

  return {
    follow: (clientX, clientY, box) =>
      to(unit(((clientX - box.left) / box.width) * 2 - 1), unit(((clientY - box.top) / box.height) * 2 - 1)),
    rest: () => to(0, 0),
    stop: () => {
      cancelAnimationFrame(frame);
      frame = 0;
      at.x = at.y = target.x = target.y = 0;
    },
  };
}
