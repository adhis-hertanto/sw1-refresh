/**
 * Background videos (ui/Image with `video`): each plays only while on screen and fades in over its
 * poster image once it is actually playing. Under reduced motion nothing is downloaded or played,
 * so the poster stays.
 */
export function initBackgroundVideos(): void {
  const videos = document.querySelectorAll<HTMLVideoElement>('video[data-background-video]');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const visible = new Set<HTMLVideoElement>();

  const update = (video: HTMLVideoElement): void => {
    if (visible.has(video) && !reduced.matches) {
      // Autoplay can be refused (e.g. low-power mode): the poster simply stays.
      video.play().catch(() => {});
    } else {
      video.pause();
      if (reduced.matches) video.removeAttribute('data-playing');
    }
  };

  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      const video = entry.target as HTMLVideoElement;
      if (entry.isIntersecting) visible.add(video);
      else visible.delete(video);
      update(video);
    }
  });

  videos.forEach((video) => {
    video.muted = true;
    video.addEventListener('playing', () => video.setAttribute('data-playing', ''));
    observer.observe(video);
  });
  reduced.addEventListener('change', () => videos.forEach(update));
}
