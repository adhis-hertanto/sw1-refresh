/**
 * Video modal island: plays a <video data-modal-video> inside a Modal (components/ui/Modal.astro)
 * when the modal opens and pauses it, back at the start, when it closes. Opening happens from a
 * click, so the browser allows the sound to start.
 */

let initialised = false;

const videoIn = (event: Event): HTMLVideoElement | null =>
  event.target instanceof HTMLElement
    ? event.target.querySelector<HTMLVideoElement>('video[data-modal-video]')
    : null;

export function initVideoModals(): void {
  if (initialised) return;
  initialised = true;

  document.addEventListener('modal:open', (event) => {
    void videoIn(event)
      ?.play()
      .catch(() => {
        /* Autoplay refused: the visible controls start it. */
      });
  });
  document.addEventListener('modal:close', (event) => {
    const video = videoIn(event);
    if (!video) return;
    video.pause();
    video.currentTime = 0;
  });
}
