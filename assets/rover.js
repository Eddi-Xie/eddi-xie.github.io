// A small rover, seen from above, that drives around the home page after the pointer.
// It steers like a real two-track robot: it turns on the spot when the target is behind it,
// each track's tread moves at its own speed, and its camera head looks straight at the pointer.
// With no pointer (or on a phone) it wanders by itself; a tap sends it there.
// It sits above the page but never takes clicks.
(() => {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const park = document.querySelector('.me');
  if (!park) return;

  const layer = document.createElement('div');
  layer.className = 'rover-layer';
  layer.setAttribute('aria-hidden', 'true');
  const trail = document.createElement('canvas');
  const bot = document.createElement('div');
  bot.className = 'rover';
  bot.innerHTML = `<svg viewBox="-50 -50 100 100">
    <g class="rv-tracks">
      <rect x="-36" y="-37" width="72" height="18" rx="8"/>
      <rect x="-36" y="19" width="72" height="18" rx="8"/>
      <line class="tread tl" x1="-31" x2="31" y1="-28" y2="-28"/>
      <line class="tread tr" x1="-31" x2="31" y1="28" y2="28"/>
    </g>
    <rect class="rv-chassis" x="-30" y="-24" width="60" height="48" rx="13"/>
    <rect class="rv-panel" x="-24" y="-14" width="17" height="28" rx="3"/>
    <path class="rv-grid" d="M-24 -5h17M-24 5h17M-15.5 -14v28"/>
    <rect class="rv-light" x="23" y="-13" width="4" height="26" rx="2"/>
    <g class="rv-head">
      <circle class="rv-neck" r="13"/>
      <rect class="rv-skull" x="-8" y="-17" width="24" height="34" rx="9"/>
      <circle class="rv-eye" cx="10" cy="-8" r="5"/>
      <circle class="rv-eye" cx="10" cy="8" r="5"/>
      <circle class="rv-glint" cx="11.5" cy="-9.5" r="1.6"/>
      <circle class="rv-glint" cx="11.5" cy="6.5" r="1.6"/>
      <path class="rv-ant" d="M-3 -12L-12 -22"/>
      <circle class="rv-tip" cx="-12" cy="-22" r="2.6"/>
    </g>
  </svg>`;
  layer.append(trail, bot);
  document.body.append(layer);

  const head = bot.querySelector('.rv-head');
  const tl = bot.querySelector('.tl');
  const tr = bot.querySelector('.tr');
  const ctx = trail.getContext('2d');
  const phone = () => window.innerWidth <= 860;
  const size = () => (phone() ? 72 : 128);

  let W = 0;
  let H = 0;
  const fit = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = document.documentElement.clientWidth;
    H = document.documentElement.scrollHeight;
    layer.style.height = `${H}px`;
    trail.width = W * dpr;
    trail.height = H * dpr;
    trail.style.width = `${W}px`;
    trail.style.height = `${H}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    bot.style.width = bot.style.height = `${size()}px`;
  };
  fit();
  window.addEventListener('resize', fit);
  window.addEventListener('load', fit);

  // Start parked beside the headline, facing it.
  const pr = (park.querySelector('h1') || park).getBoundingClientRect();
  const s = {
    x: Math.min(W - 90, pr.left + pr.width / 2 + Math.min(430, W * 0.31)),
    y: pr.top + window.scrollY + pr.height * 0.4,
    th: Math.PI,
    v: 0,
    headA: 0,
    dl: 0,
    dr: 0,
  };
  if (phone()) { s.x = W / 2; s.y = pr.bottom + window.scrollY + 40; s.th = -Math.PI / 2; }
  let target = null;
  let look = null;
  let lastMove = -1e9;
  let nextWander = 2500;
  const marks = [];
  let lastMark = { x: s.x, y: s.y };

  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  window.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    target = { x: e.pageX, y: e.pageY };
    look = target;
    lastMove = performance.now();
  });
  window.addEventListener('pointerdown', (e) => {
    target = { x: e.pageX, y: e.pageY };
    look = target;
    lastMove = performance.now();
  });

  const wander = (now) => {
    const m = size();
    target = {
      x: m + Math.random() * (W - 2 * m),
      y: window.scrollY + m + Math.random() * (Math.min(window.innerHeight, H) - 2 * m),
    };
    look = target;
    nextWander = now + 2800 + Math.random() * 2600;
  };

  let prev = performance.now();
  const frame = (now) => {
    const dt = Math.min(0.05, (now - prev) / 1000);
    prev = now;
    const k = size() / 128;
    if (now - lastMove > 5000 && now > nextWander) wander(now);

    let omega = 0;
    let vWant = 0;
    if (target) {
      const dx = target.x - s.x;
      const dy = target.y - s.y;
      const d = Math.hypot(dx, dy);
      const stop = 78 * k;
      if (d > stop) {
        const err = wrap(Math.atan2(dy, dx) - s.th);
        omega = clamp(err * 6, -5.5, 5.5);
        // Only drive forward once it is roughly facing the target.
        vWant = Math.min(560 * k, (d - stop) * 3.2) * Math.max(0, Math.cos(err)) ** 2;
      }
    }
    s.v += clamp(vWant - s.v, -1600 * dt, 900 * dt);
    s.th = wrap(s.th + omega * dt);
    s.x = clamp(s.x + Math.cos(s.th) * s.v * dt, 30, W - 30);
    s.y = clamp(s.y + Math.sin(s.th) * s.v * dt, 30, H - 30);

    // The head turns to look at the pointer, up to about 120 degrees either way.
    let want = 0;
    if (look) want = clamp(wrap(Math.atan2(look.y - s.y, look.x - s.x) - s.th), -2.1, 2.1);
    s.headA += (want - s.headA) * Math.min(1, dt * 10);

    // Each tread scrolls at its own track's speed.
    const half = 28 * k;
    s.dl -= ((s.v - omega * half) * dt) / k;
    s.dr -= ((s.v + omega * half) * dt) / k;
    tl.style.strokeDashoffset = s.dl.toFixed(1);
    tr.style.strokeDashoffset = s.dr.toFixed(1);

    const sz = size();
    bot.style.transform = `translate(${(s.x - sz / 2).toFixed(1)}px, ${(s.y - sz / 2).toFixed(1)}px) rotate(${s.th.toFixed(3)}rad)`;
    head.setAttribute('transform', `rotate(${((s.headA * 180) / Math.PI).toFixed(1)})`);

    // Tread marks that fade out behind it.
    if (Math.hypot(s.x - lastMark.x, s.y - lastMark.y) > 9 * k) {
      marks.push({ x: s.x, y: s.y, th: s.th, t: now, k });
      lastMark = { x: s.x, y: s.y };
    }
    if (marks.length || frame.dirty) {
      ctx.clearRect(0, 0, W, H);
      frame.dirty = marks.length > 0;
      while (marks.length && now - marks[0].t > 2600) marks.shift();
      marks.forEach((m) => {
        const a = 0.13 * (1 - (now - m.t) / 2600);
        ctx.save();
        ctx.translate(m.x, m.y);
        ctx.rotate(m.th);
        ctx.fillStyle = `rgba(36, 62, 130, ${a.toFixed(3)})`;
        ctx.fillRect(-2 * m.k, -32 * m.k, 4 * m.k, 12 * m.k);
        ctx.fillRect(-2 * m.k, 20 * m.k, 4 * m.k, 12 * m.k);
        ctx.restore();
      });
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
})();
