/**
 * Hover fill island: the round mask that uncovers a button's hover look ([data-hover-fill], see Button and
 * IconButton; its size and timing are CSS, in styles/global.css) is centred on the mouse. It opens where the
 * mouse comes in, follows it, and closes where it leaves.
 *
 * In a button that is part of a larger link or row, the centre is the point of the button nearest to the mouse.
 * Without a mouse (keyboard focus) it opens from the bottom. Idempotent.
 */
export function initHoverFills(): void {
  document.querySelectorAll<HTMLElement>('[data-hover-fill]').forEach((fill) => {
    if (fill.dataset.hoverFillReady) return;
    fill.dataset.hoverFillReady = 'true';
    const area = fill.closest<HTMLElement>(fill.dataset.hoverFill === 'group' ? '.group' : 'a, button, [data-inert]');
    if (!area) return;
    const centre = (event: PointerEvent): void => {
      if (event.pointerType === 'touch') return;
      const box = fill.getBoundingClientRect();
      const x = Math.min(box.width, Math.max(0, event.clientX - box.left));
      const y = Math.min(box.height, Math.max(0, event.clientY - box.top));
      fill.style.setProperty('--fill-x', `${x.toFixed(1)}px`);
      fill.style.setProperty('--fill-y', `${y.toFixed(1)}px`);
    };
    for (const type of ['pointerenter', 'pointermove', 'pointerleave'] as const)
      area.addEventListener(type, centre, { passive: true });
  });
}
