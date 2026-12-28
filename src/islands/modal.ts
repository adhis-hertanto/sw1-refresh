/**
 * Modal island: behaviour for <dialog data-modal> (see components/ui/Modal.astro).
 *
 * - Opens from any [data-modal-open="<id>"] element, from openModal(id), or from a
 *   `modal:request-open` CustomEvent ({ detail: { id } }) dispatched on document.
 * - Closes from [data-modal-close], Esc, a backdrop click, closeModal(id) or `modal:request-close`.
 * - Locks page scroll while any modal is open and returns focus to the trigger.
 * - Slides/fades via the `data-open` attribute; no animation under prefers-reduced-motion.
 * - Dispatches `modal:open` / `modal:close` on the dialog (bubbling).
 */

const CLOSE_FALLBACK_MS = 700;

interface ModalRequest {
  id: string;
}

const triggers = new WeakMap<HTMLDialogElement, HTMLElement | null>();
const closing = new WeakSet<HTMLDialogElement>();
let initialised = false;
let openCount = 0;

const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const getDialog = (id: string): HTMLDialogElement | null => {
  const el = document.getElementById(id);
  return el instanceof HTMLDialogElement && el.hasAttribute('data-modal') ? el : null;
};

const getPanel = (dialog: HTMLDialogElement): HTMLElement | null =>
  dialog.querySelector('[data-modal-panel]');

function lockScroll(): void {
  if (openCount === 0) {
    const root = document.documentElement;
    const gap = window.innerWidth - root.clientWidth;
    root.style.overflow = 'hidden';
    if (gap > 0) root.style.paddingRight = `${gap}px`;
  }
  openCount += 1;
}

function unlockScroll(): void {
  openCount = Math.max(0, openCount - 1);
  if (openCount === 0) {
    const root = document.documentElement;
    root.style.overflow = '';
    root.style.paddingRight = '';
  }
}

/** Opens the modal with this id. `trigger` is the element focus returns to on close. */
export function openModal(id: string, trigger?: HTMLElement | null): void {
  const dialog = getDialog(id);
  if (!dialog || dialog.open) return;

  const active = document.activeElement;
  triggers.set(dialog, trigger ?? (active instanceof HTMLElement ? active : null));
  closing.delete(dialog);

  lockScroll();
  dialog.showModal();
  // Browsers without `overflow: clip` scroll the sheet, still below the screen, to its focused button.
  dialog.scrollTop = 0;
  // Force a frame with the closed styles so the transition to the open state runs.
  void dialog.offsetHeight;
  dialog.setAttribute('data-open', '');
  getPanel(dialog)?.setAttribute('data-open', '');
  dialog.dispatchEvent(new CustomEvent('modal:open', { bubbles: true }));
}

/** Closes the modal with this id, animating out unless reduced motion is requested. */
export function closeModal(id: string): void {
  const dialog = getDialog(id);
  if (dialog) requestClose(dialog);
}

function requestClose(dialog: HTMLDialogElement): void {
  if (!dialog.open || closing.has(dialog)) return;
  const panel = getPanel(dialog);

  dialog.removeAttribute('data-open');
  panel?.removeAttribute('data-open');

  if (!panel || prefersReducedMotion()) {
    dialog.close();
    return;
  }

  closing.add(dialog);
  let done = false;
  const finish = () => {
    if (done) return;
    done = true;
    panel.removeEventListener('transitionend', onEnd);
    window.clearTimeout(timer);
    closing.delete(dialog);
    if (dialog.open) dialog.close();
  };
  const onEnd = (event: TransitionEvent) => {
    if (event.target === panel) finish();
  };
  const timer = window.setTimeout(finish, CLOSE_FALLBACK_MS);
  panel.addEventListener('transitionend', onEnd);
}

function setUpDialog(dialog: HTMLDialogElement): void {
  if (dialog.dataset.modalReady) return;
  dialog.dataset.modalReady = 'true';

  // Esc: run the closing animation instead of the instant native close.
  dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    requestClose(dialog);
  });

  // Backdrop click: only when the press and the release both landed outside the panel.
  let pressedOnBackdrop = false;
  dialog.addEventListener('pointerdown', (event) => {
    pressedOnBackdrop = event.target === dialog;
  });
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog && pressedOnBackdrop) requestClose(dialog);
    pressedOnBackdrop = false;
  });

  dialog.addEventListener('click', (event) => {
    if (event.target instanceof Element && event.target.closest('[data-modal-close]')) requestClose(dialog);
  });

  // Every close path (including a plain dialog.close()) ends here.
  dialog.addEventListener('close', () => {
    dialog.removeAttribute('data-open');
    getPanel(dialog)?.removeAttribute('data-open');
    unlockScroll();
    const trigger = triggers.get(dialog);
    triggers.delete(dialog);
    if (trigger?.isConnected) trigger.focus();
    dialog.dispatchEvent(new CustomEvent('modal:close', { bubbles: true }));
  });
}

export function initModal(): void {
  document.querySelectorAll<HTMLDialogElement>('dialog[data-modal]').forEach(setUpDialog);
  if (initialised) return;
  initialised = true;

  document.addEventListener('click', (event) => {
    if (!(event.target instanceof Element)) return;
    const trigger = event.target.closest<HTMLElement>('[data-modal-open]');
    const id = trigger?.dataset.modalOpen;
    if (trigger && id) {
      event.preventDefault();
      openModal(id, trigger);
    }
  });

  document.addEventListener('modal:request-open', (event) => {
    const { detail } = event as CustomEvent<ModalRequest>;
    openModal(detail.id);
  });
  document.addEventListener('modal:request-close', (event) => {
    const { detail } = event as CustomEvent<ModalRequest>;
    closeModal(detail.id);
  });
}
