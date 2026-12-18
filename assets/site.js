// Shared by every page: scroll reveals, and clips that play only while on screen.
document.documentElement.classList.add('js');
const motionWanted = window.matchMedia('(prefers-reduced-motion: no-preference)').matches;

// Reveal cards as they scroll into view.
const revealer = 'IntersectionObserver' in window
  ? new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (e.isIntersecting) {
        e.target.classList.add('in');
        revealer.unobserve(e.target);
      }
    });
  }, { rootMargin: '0px 0px -8% 0px' })
  : null;
window.observeReveal = (el) => (revealer ? revealer.observe(el) : el.classList.add('in'));
document.querySelectorAll('.reveal').forEach(window.observeReveal);

// Clips with a Play/Pause button (project pages). Without JS the native controls stay.
document.querySelectorAll('.frame').forEach((frame) => {
  const video = frame.querySelector('video');
  const button = frame.querySelector('.play');
  if (!video || !button) return;
  const setLabel = (text) => { button.textContent = text; };
  video.addEventListener('playing', () => setLabel('Pause'));
  video.addEventListener('pause', () => setLabel('Play'));
  video.removeAttribute('controls');
  button.hidden = false;
  button.addEventListener('click', () => {
    if (video.paused) {
      delete frame.dataset.held;
      video.play().catch(() => setLabel('Play'));
    } else {
      frame.dataset.held = '';
      video.pause();
    }
  });
});

// Any muted looping clip plays only while on screen, and never for reduced-motion visitors.
window.watchClip = (() => {
  if (!motionWanted || !('IntersectionObserver' in window)) return () => {};
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      const v = e.target.querySelector('video') || e.target;
      const held = e.target.dataset && 'held' in e.target.dataset;
      if (e.isIntersecting && !held) v.play().catch(() => {});
      else if (!v.paused) v.pause();
    });
  }, { threshold: 0.35 });
  return (el) => io.observe(el);
})();
document.querySelectorAll('.frame').forEach(window.watchClip);

// Clip albums in the plain list: a strip of clips swiped sideways. Each clip's still loads
// once it comes into the strip's view, and the clip plays while it is on screen.
document.querySelectorAll('.lf-album video').forEach((v) => {
  if (v.dataset.poster) {
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((entries) => {
        if (!entries[0].isIntersecting) return;
        v.poster = v.dataset.poster;
        io.disconnect();
      });
      io.observe(v);
    } else {
      v.poster = v.dataset.poster;
    }
  }
  window.watchClip(v);
});
