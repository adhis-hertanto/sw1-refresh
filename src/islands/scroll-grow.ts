/**
 * Scroll grow island: a picture that grows as it scrolls up the screen (Home's intro video on phones, see
 * components/sections/ProjectsIntro.astro). Writes how far along it is, 0 to 1, to the custom property `--grow` on
 * [data-scroll-grow]; the component's CSS turns that into a scale, and ignores it from 640px up and under reduced
 * motion. The element keeps its full-size box, so nothing around it moves.
 *
 * It starts with the box's top edge at START of the viewport height and is done at END, which is when the first
 * card of the stage below it comes up. Idempotent.
 */

const START = 0.7;
const END = 0.2;

function setUp(el: HTMLElement): void {
  const box = el.parentElement;
  if (!box || el.dataset.growReady) return;
  el.dataset.growReady = 'true';
  let frame = 0;

  const update = (): void => {
    frame = 0;
    const top = box.getBoundingClientRect().top / window.innerHeight;
    const progress = Math.min(1, Math.max(0, (START - top) / (START - END)));
    el.style.setProperty('--grow', progress.toFixed(4));
  };
  const queue = (): void => {
    if (!frame) frame = requestAnimationFrame(update);
  };

  window.addEventListener('scroll', queue, { passive: true });
  window.addEventListener('resize', queue);
  update();
}

export function initScrollGrow(): void {
  document.querySelectorAll<HTMLElement>('[data-scroll-grow]').forEach(setUp);
}
