/**
 * Capability list island: keeps the active capability in step with the scroll position (see
 * components/sections/CapabilityList.astro).
 *
 * The active row is the last row whose top edge has reached the middle of the viewport (the first
 * row until then). The row and the photo at the same index get a `data-active` attribute; the
 * markup's classes do the rest (white name, plus button, photo cross-fade). Reading and writing
 * attributes only, so it runs under reduced motion too (the fade is switched off by global.css).
 *
 * Markup contract: [data-capability-list] holding [data-cap-row] and [data-cap-image], in the same
 * order. Idempotent.
 */

const ACTIVE_LINE = 0.5;

function setUpList(root: HTMLElement): void {
  if (root.dataset.listReady) return;
  const rows = Array.from(root.querySelectorAll<HTMLElement>('[data-cap-row]'));
  const images = Array.from(root.querySelectorAll<HTMLElement>('[data-cap-image]'));
  if (rows.length === 0) return;
  root.dataset.listReady = 'true';

  let active = 0;
  let frame = 0;

  const show = (index: number): void => {
    active = index;
    rows.forEach((row, i) => row.toggleAttribute('data-active', i === index));
    images.forEach((image, i) => image.toggleAttribute('data-active', i === index));
  };

  const update = (): void => {
    frame = 0;
    const line = window.innerHeight * ACTIVE_LINE;
    let next = 0;
    rows.forEach((row, i) => {
      if (row.getBoundingClientRect().top <= line) next = i;
    });
    if (next !== active) show(next);
  };

  const queue = (): void => {
    if (!frame) frame = requestAnimationFrame(update);
  };

  window.addEventListener('scroll', queue, { passive: true });
  window.addEventListener('resize', queue);
  update();
}

export function initCapabilityList(): void {
  for (const root of document.querySelectorAll<HTMLElement>('[data-capability-list]')) setUpList(root);
}
