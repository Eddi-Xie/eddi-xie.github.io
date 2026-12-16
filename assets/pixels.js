// Background: a field of small blue pixels that lights up around the pointer and fades
// behind it, like a trail. Mouse only; skipped for reduced motion.
(() => {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const canvas = document.createElement('canvas');
  canvas.className = 'pixels';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.prepend(canvas);
  const g = canvas.getContext('2d');
  const CELL = 13;     // grid pitch, CSS pixels
  const REACH = 190;   // how far from the pointer pixels light up
  let cols = 0;
  let rows = 0;
  let energy = new Float32Array(0);
  let grain = new Float32Array(0);
  let dpr = 1;
  const size = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(window.innerWidth * dpr);
    canvas.height = Math.round(window.innerHeight * dpr);
    cols = Math.ceil(window.innerWidth / CELL) + 1;
    rows = Math.ceil(window.innerHeight / CELL) + 1;
    energy = new Float32Array(cols * rows);
    grain = new Float32Array(cols * rows);
    // Each pixel has its own fixed sensitivity, so the lit patch looks scattered, not solid.
    for (let i = 0; i < grain.length; i += 1) grain[i] = Math.random();
  };
  size();
  window.addEventListener('resize', size);

  let px = -1e4;
  let py = -1e4;
  let lastX = px;
  let lastY = py;
  let running = false;
  let prev = 0;
  const stamp = (x, y, power) => {
    const c0 = Math.max(0, Math.floor((x - REACH) / CELL));
    const c1 = Math.min(cols - 1, Math.ceil((x + REACH) / CELL));
    const r0 = Math.max(0, Math.floor((y - REACH) / CELL));
    const r1 = Math.min(rows - 1, Math.ceil((y + REACH) / CELL));
    for (let r = r0; r <= r1; r += 1) {
      for (let c = c0; c <= c1; c += 1) {
        const d = Math.hypot(c * CELL - x, r * CELL - y) / REACH;
        if (d >= 1) continue;
        const i = r * cols + c;
        // Near the pointer most pixels light; further out only the sensitive ones do.
        const fall = (1 - d) ** 2;
        if (grain[i] > 1 - fall * 0.95) {
          const e = fall * (0.45 + 0.55 * grain[i]) * power;
          if (e > energy[i]) energy[i] = e;
        }
      }
    }
  };
  const frame = (now) => {
    const dt = Math.min(0.05, (now - prev) / 1000);
    prev = now;
    // Stamp along the path since the last frame, so a fast move leaves an unbroken trail.
    const dist = Math.hypot(px - lastX, py - lastY);
    if (dist < 2000) {
      const n = Math.max(1, Math.ceil(dist / 40));
      for (let k = 1; k <= n; k += 1) stamp(lastX + ((px - lastX) * k) / n, lastY + ((py - lastY) * k) / n, 1);
    }
    lastX = px;
    lastY = py;
    const fade = Math.exp(-dt * 1.5);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, window.innerWidth, window.innerHeight);
    let alive = false;
    for (let i = 0; i < energy.length; i += 1) {
      let e = energy[i] * fade;
      if (e < 0.02) e = 0;
      energy[i] = e;
      if (!e) continue;
      alive = true;
      const s = 2 + e * 2.2;
      g.fillStyle = `rgba(47,107,234,${(e * 0.78).toFixed(3)})`;
      g.fillRect((i % cols) * CELL - s / 2, Math.floor(i / cols) * CELL - s / 2, s, s);
    }
    if (alive) requestAnimationFrame(frame);
    else running = false;
  };
  window.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    px = e.clientX;
    py = e.clientY;
    if (lastX < -1e3) { lastX = px; lastY = py; }
    if (!running) { running = true; prev = performance.now(); requestAnimationFrame(frame); }
  }, { passive: true });
  document.addEventListener('pointerleave', () => { px = -1e4; py = -1e4; lastX = px; lastY = py; });
})();
