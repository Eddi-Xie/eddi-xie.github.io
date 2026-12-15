// Each clip gets a Play/Pause control, and plays only while it is on screen.
// Without JS the native controls stay and nothing moves on its own.
const motionWanted = window.matchMedia('(prefers-reduced-motion: no-preference)').matches;

document.querySelectorAll('.frame').forEach((frame) => {
  const video = frame.querySelector('video');
  const button = frame.querySelector('.play');
  const setLabel = (text) => { button.textContent = text; };

  // The label follows real playback, so it stays honest if a file fails to load.
  video.addEventListener('playing', () => setLabel('Pause'));
  video.addEventListener('pause', () => setLabel('Play'));

  const start = async () => {
    try {
      await video.play();
    } catch {
      // Refused by reduced motion, low-power mode, a data saver or a missing file.
      setLabel('Play');
    }
  };

  video.removeAttribute('controls');
  button.hidden = false;

  button.addEventListener('click', () => {
    if (video.paused) {
      delete frame.dataset.held;
      start();
    } else {
      // Remember a deliberate pause so scrolling past does not override it.
      frame.dataset.held = '';
      video.pause();
    }
  });
});

if (motionWanted && 'IntersectionObserver' in window) {
  const watcher = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      const frame = entry.target;
      const video = frame.querySelector('video');
      if (entry.isIntersecting) {
        if (!('held' in frame.dataset)) video.play().catch(() => {});
      } else if (!video.paused) {
        video.pause();
      }
    });
  }, { threshold: 0.4 });
  document.querySelectorAll('.frame').forEach((frame) => watcher.observe(frame));
}
