/**
 * Approach scroll island: drives the Capabilities "Our Approach" / "Methodology" section
 * ([data-approach], see components/sections/CapabilitiesApproach.astro).
 *
 * The wrapper is six screens tall and its section is pinned; progress t (0 to 1) is how far the
 * wrapper has scrolled past. Over t:
 *   0.00 to 0.08  the approach paragraph fades in, rising 16px
 *   0.10 to 0.40  four arcs draw one after the other (a clockwise quarter each, with a gap)
 *   0.42 to 0.66  the four step dots and labels fade in one after the other
 *   0.66 to 0.74  the approach paragraph, dots and labels fade out
 *   0.66 to 0.80  the gaps between the arcs close into one circle
 *   0.80 to 0.88  the methodology paragraph fades in, rising 16px
 * Updates run in requestAnimationFrame on scroll and resize.
 *
 * Live only while the viewport is at least 640px tall and motion is allowed: the wrapper gets
 * `data-live` (which pins it and shows the circle); otherwise listeners are removed, `data-live`
 * is dropped and every inline style is cleared, leaving the static layout. Idempotent.
 */

const LIVE = '(min-height: 40rem) and (max-aspect-ratio: 9/4) and (prefers-reduced-motion: no-preference)';
const RADIUS = 380;
const MAX_GAP = 13;
const RISE = 16;

const clamp = (value: number): number => Math.min(1, Math.max(0, value));
const ramp = (value: number, from: number, to: number): number => clamp((value - from) / (to - from));

const point = (angle: number, radius: number): string => {
  const rad = (angle * Math.PI) / 180;
  return `${(radius * Math.sin(rad)).toFixed(1)} ${(-radius * Math.cos(rad)).toFixed(1)}`;
};

/** Arc of the circle centred on `centre` degrees, `half` degrees to either side. */
const arc = (centre: number, half: number): string =>
  `M ${point(centre - half, RADIUS)} A ${RADIUS} ${RADIUS} 0 0 1 ${point(centre + half, RADIUS)}`;

function setUpApproach(root: HTMLElement): void {
  if (root.dataset.approachReady) return;
  root.dataset.approachReady = 'true';

  const arcs = Array.from(root.querySelectorAll<SVGPathElement>('[data-ap-arc]'));
  const dots = Array.from(root.querySelectorAll<SVGCircleElement>('[data-ap-dot]'));
  const labels = Array.from(root.querySelectorAll<HTMLElement>('[data-ap-label]'));
  const approach = root.querySelector<HTMLElement>('[data-ap-approach]');
  const method = root.querySelector<HTMLElement>('[data-ap-method]');
  const live = window.matchMedia(LIVE);
  let frame = 0;
  let gapKey = '';

  const show = (element: HTMLElement | null, opacity: number, rise: number): void => {
    if (!element) return;
    element.style.opacity = opacity.toFixed(3);
    element.style.transform = `translate(-50%, calc(-50% + ${rise}px))`;
  };

  const update = (): void => {
    frame = 0;
    const rect = root.getBoundingClientRect();
    const t = clamp(-rect.top / Math.max(1, rect.height - window.innerHeight));
    const out = 1 - ramp(t, 0.66, 0.74);
    const gap = MAX_GAP * (1 - ramp(t, 0.66, 0.8));

    const key = gap.toFixed(2);
    arcs.forEach((path, index) => {
      if (key !== gapKey) path.setAttribute('d', arc(index * 90, 45 - gap));
      const start = 0.1 + 0.075 * index;
      path.style.strokeDashoffset = (100 * (1 - ramp(t, start, start + 0.075))).toFixed(2);
    });
    gapKey = key;

    dots.forEach((dot, index) => {
      dot.style.opacity = (ramp(t, 0.42 + 0.055 * index, 0.47 + 0.055 * index) * out).toFixed(3);
    });
    labels.forEach((label, index) => {
      label.style.opacity = (ramp(t, 0.42 + 0.055 * index, 0.47 + 0.055 * index) * out).toFixed(3);
    });

    const inApproach = ramp(t, 0, 0.08);
    show(approach, inApproach * out, Math.round((1 - inApproach) * RISE));
    const inMethod = ramp(t, 0.8, 0.88);
    show(method, inMethod, Math.round((1 - inMethod) * RISE));
  };

  const schedule = (): void => {
    if (!frame) frame = requestAnimationFrame(update);
  };

  const clear = (): void => {
    arcs.forEach((path) => path.removeAttribute('style'));
    dots.forEach((dot) => dot.removeAttribute('style'));
    [...labels, approach, method].forEach((element) => element?.removeAttribute('style'));
    gapKey = '';
  };

  const sync = (): void => {
    if (live.matches) {
      root.setAttribute('data-live', '');
      window.addEventListener('scroll', schedule, { passive: true });
      window.addEventListener('resize', schedule);
      update();
    } else {
      root.removeAttribute('data-live');
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      clear();
    }
  };

  live.addEventListener('change', sync);
  sync();
}

export function initApproachScroll(): void {
  document.querySelectorAll<HTMLElement>('[data-approach]').forEach(setUpApproach);
}
