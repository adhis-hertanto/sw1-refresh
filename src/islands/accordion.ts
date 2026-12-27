/**
 * Accordion island: opens and closes native <details> rows with motion (see
 * components/sections/CertificationAccordion.astro). Opening one closes the others in the same [data-accordion].
 *
 * The panel's height runs to its new size while its content fades and rises; a click half way turns it round from where it is.
 * Anything marked [data-accordion-reveal] in it is uncovered from bottom to top meanwhile.
 * A closing row keeps `open` until its panel is shut and carries `data-closing` meanwhile, for the icon.
 * Without JavaScript the rows open natively, one at a time through their shared `name`; with
 * reduced motion they switch at once.
 *
 * Markup contract: [data-accordion] holding <details>, each a <summary> then [data-accordion-panel] with one child.
 */
const DURATION = 600;
/** The site's picture reveal (styles/global.css): the mask, and the picture settling inside it. */
const REVEAL_DURATION = 1000;
const SETTLE_DURATION = 1400;
const REVEAL_DELAY = 150;

const prefersReducedMotion = (): boolean => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function setUp(root: HTMLElement): void {
  if (root.dataset.accordionReady) return;
  root.dataset.accordionReady = 'true';
  const rows = Array.from(root.querySelectorAll('details'));

  const toggle = (row: HTMLDetailsElement, open: boolean): void => {
    const panel = row.querySelector<HTMLElement>('[data-accordion-panel]');
    const content = panel?.firstElementChild;
    if (!panel || !content || open === (row.open && !row.hasAttribute('data-closing'))) return;

    // Where the panel is now, also in the middle of a run.
    const from = row.open ? panel.offsetHeight : 0;
    const fromOpacity = row.open ? getComputedStyle(content).opacity : '0';
    for (const animation of [...panel.getAnimations(), ...content.getAnimations()]) animation.cancel();
    row.toggleAttribute('data-closing', !open);
    if (open) row.open = true;
    const finish = (): void => {
      if (!open) row.open = false;
      row.removeAttribute('data-closing');
    };
    if (prefersReducedMotion()) {
      finish();
      return;
    }

    const easing = getComputedStyle(root).getPropertyValue('--ease-open').trim() || 'ease-in-out';
    const to = open ? panel.offsetHeight : 0;
    const run = panel.animate(
      { height: [`${from}px`, `${to}px`], overflow: ['clip', 'clip'] },
      { duration: DURATION, easing, fill: 'forwards' },
    );
    content.animate(
      { opacity: [fromOpacity, open ? '1' : '0'], translate: open ? ['0 1.5rem', '0 0'] : ['0 0', '0 0'] },
      { duration: open ? DURATION : DURATION / 2, easing, fill: 'forwards' },
    );
    if (open && from === 0) {
      for (const picture of panel.querySelectorAll('[data-accordion-reveal]')) {
        picture.animate(
          { clipPath: ['inset(100% 0 0 0)', 'inset(0)'] },
          { duration: REVEAL_DURATION, delay: REVEAL_DELAY, easing, fill: 'backwards' },
        );
        picture
          .querySelector('img')
          ?.animate(
            { scale: ['1.12', '1'] },
            { duration: SETTLE_DURATION, delay: REVEAL_DELAY, easing, fill: 'backwards' },
          );
      }
    }
    run.onfinish = () => {
      finish();
      for (const animation of [...panel.getAnimations(), ...content.getAnimations()]) animation.cancel();
    };
  };

  rows.forEach((row) => {
    // The browser would shut the other row at once.
    row.removeAttribute('name');
    row.querySelector('summary')?.addEventListener('click', (event) => {
      event.preventDefault();
      const open = !row.open || row.hasAttribute('data-closing');
      rows.forEach((other) => toggle(other, other === row && open));
    });
  });
}

export function initAccordions(): void {
  document.querySelectorAll<HTMLElement>('[data-accordion]').forEach(setUp);
}
