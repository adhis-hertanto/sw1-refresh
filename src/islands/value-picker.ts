/**
 * Value picker island: selects one value of the About "What we believe in" section (see
 * components/sections/ValuesRow.astro).
 *
 * Clicking a value's button moves `data-active` to that row and to the photo at the same index and
 * updates aria-pressed; the markup's classes do the rest (white name, open description, photo
 * cross-fade, switched off by global.css under reduced motion).
 *
 * Markup contract: [data-value-picker] holding [data-value-row] (each with a <button>) and
 * [data-value-image], in the same order. Idempotent.
 */

function setUpPicker(root: HTMLElement): void {
  if (root.dataset.pickerReady) return;
  const rows = Array.from(root.querySelectorAll<HTMLElement>('[data-value-row]'));
  const images = Array.from(root.querySelectorAll<HTMLElement>('[data-value-image]'));
  if (rows.length === 0) return;
  root.dataset.pickerReady = 'true';

  const show = (index: number): void => {
    rows.forEach((row, i) => {
      row.toggleAttribute('data-active', i === index);
      row.querySelector('button')?.setAttribute('aria-pressed', String(i === index));
    });
    images.forEach((image, i) => image.toggleAttribute('data-active', i === index));
  };

  rows.forEach((row, index) => row.querySelector('button')?.addEventListener('click', () => show(index)));
}

export function initValuePickers(): void {
  for (const root of document.querySelectorAll<HTMLElement>('[data-value-picker]')) setUpPicker(root);
}
