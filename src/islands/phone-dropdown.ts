/**
 * Phone dropdown island: opens and closes an InfoBlock that folds up on phones (components/ui/InfoBlock.astro,
 * which holds the look and the motion). Each [data-dropdown-toggle] button switches the panel its
 * `aria-controls` names; blocks open independently. Idempotent.
 */
function setUp(button: HTMLButtonElement): void {
  if (button.dataset.dropdownReady) return;
  button.dataset.dropdownReady = 'true';
  const panel = document.getElementById(button.getAttribute('aria-controls') ?? '');
  button.addEventListener('click', () => {
    const open = button.getAttribute('aria-expanded') !== 'true';
    button.setAttribute('aria-expanded', String(open));
    panel?.toggleAttribute('data-open', open);
  });
}

export function initPhoneDropdowns(): void {
  document.querySelectorAll<HTMLButtonElement>('[data-dropdown-toggle]').forEach(setUp);
}
