// A wall of looping clips and photos, with filter chips. Data lives in assets/media.js.
(() => {
  const wall = document.querySelector('[data-wall]');
  if (!wall) return;
  const key = wall.dataset.wall;
  const items = (window.MEDIA && window.MEDIA[key]) || [];
  const heights = [1.25, 0.8, 1.45, 1, 0.75, 1.3];

  const tiles = [];
  if (items.length) {
    items.forEach((m) => {
      const fig = document.createElement('figure');
      fig.className = 'tile reveal';
      fig.dataset.tag = m.tag || '';
      if (/\.(mp4|webm|mov)$/i.test(m.src)) {
        const v = document.createElement('video');
        Object.assign(v, { muted: true, loop: true, playsInline: true, preload: 'metadata' });
        v.setAttribute('muted', '');
        if (m.poster) v.poster = m.poster;
        v.src = m.src;
        v.setAttribute('aria-label', m.caption || m.tag || 'Clip');
        fig.append(v);
        window.watchClip(fig);
      } else {
        const img = document.createElement('img');
        Object.assign(img, { src: m.src, alt: m.caption || '', loading: 'lazy', decoding: 'async' });
        fig.append(img);
      }
      if (m.caption) {
        const c = document.createElement('figcaption');
        c.textContent = m.caption;
        fig.append(c);
      }
      tiles.push(fig);
    });
  } else {
    (window.MEDIA_PLACEHOLDERS[key] || []).forEach(([tag, name], i) => {
      const fig = document.createElement('figure');
      fig.className = 'tile ph-tile reveal';
      fig.dataset.tag = tag;
      fig.style.aspectRatio = `1 / ${heights[i % heights.length]}`;
      fig.innerHTML = `<span>${name}</span><figcaption>Coming soon</figcaption>`;
      tiles.push(fig);
    });
  }
  wall.append(...tiles);
  tiles.forEach(window.observeReveal);

  document.querySelectorAll('.filters button').forEach((b, _, all) => {
    b.addEventListener('click', () => {
      all.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      const f = b.dataset.filter;
      tiles.forEach((t) => { t.hidden = f !== 'All' && t.dataset.tag !== f; });
    });
  });
})();
