// Skills web: a mind map with me in the middle and three branches on each side.
// - Sub-skills stay folded until clicked. Hovering a folded skill previews them, faded.
// - The whole web tilts a little with the pointer, for depth.
// - Clicking a skill opens a dropdown with my level and the projects that used it.
// - The two dropdowns in the header filter it: pick a project to light up the skills it used,
//   or a level to see everything I rate at that level.
// On phones the same data becomes a folding list. Data: assets/skills-data.js.
(() => {
  const DATA = window.SKILLS;
  const PROJ = window.PROJECTS;
  const LEVELS = window.LEVELS;
  const svg = document.querySelector('.web svg');
  const wrap = document.querySelector('.web-wrap');
  const pop = document.querySelector('.pop');
  const list = document.querySelector('.web-list');
  const bar = document.querySelector('.web-filters');
  if (!DATA || !svg) return;
  const NS = 'http://www.w3.org/2000/svg';
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- Tree ----------
  let uid = 0;
  const all = [];
  const make = (d, parent, depth, b, side) => {
    const n = { id: uid++, d, parent, depth, b: d.b || b, side: d.side || side, open: false, x: 0, y: 0 };
    n.kids = (d.k || []).map((k) => make(k, n, depth + 1, n.b, n.side));
    all.push(n);
    return n;
  };
  const root = { id: uid++, d: { n: 'Eddi' }, depth: 0, kids: [], open: true, x: 0, y: 0, b: 'soft', side: 'mid' };
  all.push(root);
  root.kids = DATA.map((d) => make(d, root, 1));
  root.kids.forEach((n) => { n.open = true; });

  const leaves = (n) => (n.kids.length ? n.kids.flatMap(leaves) : [n]);
  const lineage = (n) => { const out = []; for (let p = n; p; p = p.parent) out.push(p); return out; };
  const usesOf = (n) => {
    const set = new Set(n.d.use || []);
    n.kids.forEach((k) => usesOf(k).forEach((u) => set.add(u)));
    return [...set];
  };
  // A group's level is the average of the rated skills under it.
  const levelOf = (n) => {
    if (n.d.r) return n.d.r;
    const rated = leaves(n).map((l) => l.d.r).filter(Boolean);
    return rated.length && n.kids.length ? rated.reduce((a, b) => a + b, 0) / rated.length : 0;
  };
  all.forEach((n) => { n.level = n === root ? 0 : levelOf(n); });
  const levelName = (v) => (v ? LEVELS[Math.round(v)].name : 'Unrated');

  // ---------- Layout ----------
  const X = [0, 190, 380, 660];
  const ROW = 38;
  const GAP = 22;
  const visibleKids = (n) => (n.open ? n.kids : []);
  const layout = () => {
    let maxH = 0;
    ['left', 'right'].forEach((side) => {
      let y = 0;
      const place = (n) => {
        n.x = (side === 'left' ? -1 : 1) * X[n.depth];
        const ks = visibleKids(n);
        if (!ks.length) { n.y = y; y += ROW; return; }
        ks.forEach(place);
        n.y = (ks[0].y + ks[ks.length - 1].y) / 2;
      };
      const branches = root.kids.filter((n) => n.side === side);
      branches.forEach((b, i) => { if (i) y += GAP; place(b); });
      const h = y - ROW;
      branches.forEach(function shift(n) { n.y -= h / 2; visibleKids(n).forEach(shift); });
      maxH = Math.max(maxH, h);
    });
    return maxH;
  };

  // ---------- Elements ----------
  const gLinks = document.createElementNS(NS, 'g');
  const gNodes = document.createElementNS(NS, 'g');
  svg.append(gLinks, gNodes);
  const radius = (n) => {
    if (n === root) return 58;
    if (n.depth === 1) return 13;
    return n.level ? 4 + 1.7 * n.level : 5;
  };
  all.forEach((n) => {
    const g = document.createElementNS(NS, 'g');
    const cls = ['node', `l${n.depth}`, `b-${n.b}`];
    if (n === root) cls.push('root');
    if (n.kids.length && n !== root) cls.push('has-kids');
    if (!n.level && n.depth > 1) cls.push('unrated');
    g.setAttribute('class', cls.join(' '));
    g.setAttribute('tabindex', '0');
    g.setAttribute('role', 'button');
    const fold = n.kids.length && n.depth > 1;
    g.setAttribute('aria-label', n === root ? 'Eddi' : `${n.d.n}${fold ? `, ${n.kids.length} sub-skills` : ''}${n.depth > 1 ? `, ${levelName(n.level)}` : ''}`);
    const c = document.createElementNS(NS, 'circle');
    c.setAttribute('r', radius(n));
    const t = document.createElementNS(NS, 'text');
    t.textContent = n.d.n + (fold ? `  +${n.kids.length}` : '');
    const left = n.side === 'left';
    if (n === root) {
      t.setAttribute('text-anchor', 'middle');
      t.setAttribute('dy', '14');
    } else if (n.depth === 1) {
      t.setAttribute('text-anchor', 'middle');
      t.setAttribute('dy', '-24');
    } else {
      t.setAttribute('text-anchor', left ? 'end' : 'start');
      t.setAttribute('dx', left ? -18 : 18);
      t.setAttribute('dy', '6');
    }
    g.append(c, t);
    // Its level, shown beside the name while the pointer is on it.
    if (n.depth > 1 && n.level) {
      const lv = document.createElementNS(NS, 'text');
      lv.setAttribute('class', 'lv');
      lv.setAttribute('text-anchor', left ? 'end' : 'start');
      lv.setAttribute('dy', '22');   // under the name, clear of any sub-skills beside it
      lv.setAttribute('dx', left ? -18 : 18);
      lv.textContent = `Lv ${Number.isInteger(n.level) ? n.level : n.level.toFixed(1)} · ${levelName(n.level)}`;
      n.lv = lv;
      g.append(lv);
    }
    n.el = g;
    gNodes.append(g);
    if (n.parent) {
      const p = document.createElementNS(NS, 'path');
      p.setAttribute('class', `link b-${n.b}`);
      n.link = p;
      gLinks.append(p);
    }
  });
  const measure = (n) => {
    n.labelW = n.el.querySelector('text').getComputedTextLength();
  };
  all.forEach(measure);

  // ---------- Drawing ----------
  const curve = (a, b) => {
    const mx = (a.x + b.x) / 2;
    return `M${a.x} ${a.y}C${mx} ${a.y} ${mx} ${b.y} ${b.x} ${b.y}`;
  };
  const shown = (n) => !n.parent || (n.parent.open && shown(n.parent));
  let tween = null;
  let viewH = 0;

  // ---------- View: zoom and pan ----------
  // The page never scrolls. The web is drawn at a readable size, and when it is bigger than
  // the screen you zoom with the wheel or a pinch and pan by resting the pointer near an edge.
  const WIDE = 1800;       // content width, in drawing units
  const READABLE = 0.66;   // smallest scale the page picks by itself (screen px per unit)
  const cam = { x: 0, y: 0, s: 0, tx: 0, ty: 0, ts: 0, h: 560, touched: false, vx: 0, vy: 0, focus: null };
  const PAD = 30;          // screen px kept clear around whatever was just clicked
  let camRaf = 0;
  const pxSize = () => { const r = svg.getBoundingClientRect(); return [Math.max(r.width, 1), Math.max(r.height, 1)]; };
  const fitScale = () => { const [w, hh] = pxSize(); return Math.min(w / WIDE, hh / (viewH || 560)); };
  const homeScale = () => Math.min(1.15, Math.max(fitScale(), READABLE));
  const clampCam = (c, sc, key) => {
    const [w, hh] = pxSize();
    const mx = Math.max(0, (WIDE - w / sc) / 2 + 40);
    const my = Math.max(0, (cam.h - hh / sc) / 2 + 40);
    let lx = -mx;
    let hx = mx;
    let ly = -my;
    let hy = my;
    // The clicked skill, its sub-skills and its card may reach past the web's own edge.
    if (cam.focus) {
      const r = focusRange(cam.focus, sc);
      lx = Math.min(lx, r.x[1]); hx = Math.max(hx, r.x[0]);
      ly = Math.min(ly, r.y[1]); hy = Math.max(hy, r.y[0]);
    }
    c[key + 'x'] = Math.max(lx, Math.min(hx, c[key + 'x']));
    c[key + 'y'] = Math.max(ly, Math.min(hy, c[key + 'y']));
  };
  // The box, in drawing units, around a skill, its open sub-skills and its card at scale sc.
  const focusBox = (n, sc) => {
    const b = { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity };
    const add = (x0, y0, x1, y1) => {
      b.x0 = Math.min(b.x0, x0); b.x1 = Math.max(b.x1, x1);
      b.y0 = Math.min(b.y0, y0); b.y1 = Math.max(b.y1, y1);
    };
    [n, ...(n.open ? n.kids : [])].forEach((p) => {
      if (p.depth <= 1) { const hw = Math.max(16, p.labelW / 2); add(p.x - hw, p.y - 44, p.x + hw, p.y + 16); return; }
      const lab = 18 + p.labelW;
      if (p.side === 'left') add(p.x - lab, p.y - 14, p.x + 12, p.y + 14);
      else add(p.x - 12, p.y - 14, p.x + lab, p.y + 14);
    });
    if (selected === n && !pop.hidden) {
      const pw = pop.offsetWidth / sc;
      // A very tall card is not allowed to force the zoom right out; it is clamped on screen instead.
      const ph = Math.min(pop.offsetHeight, pxSize()[1] * 0.6) / sc;
      const left = n.side === 'left';
      let px;
      let py;
      if (n.open && n.kids.length && n.depth > 1) {
        py = n.y - 10 - 12 / sc;
        px = left ? n.x + 10 + 14 / sc : n.x - 10 - 14 / sc - pw;
      } else {
        py = n.y + 14 + 8 / sc;
        px = left ? n.x + 12 - pw : n.x - 12;
      }
      add(px, py, px + pw, py + ph);
    }
    return b;
  };
  // Where the view's centre may sit so that box is fully on screen.
  const focusRange = (n, sc) => {
    const [w, hh] = pxSize();
    const b = focusBox(n, sc);
    const hw = (w / 2 - PAD) / sc;
    const hv = (hh / 2 - PAD) / sc;
    const span = (lo, hi) => (lo <= hi ? [lo, hi] : [(lo + hi) / 2, (lo + hi) / 2]);
    return { x: span(b.x1 - hw, b.x0 + hw), y: span(b.y1 - hv, b.y0 + hv), b };
  };
  // After a click: zoom out if the box does not fit, then slide just far enough to show it.
  const keepInView = (n) => {
    const [w, hh] = pxSize();
    let sc = cam.ts;
    for (let i = 0; i < 4; i += 1) {
      const b = focusBox(n, sc);
      const fit = Math.min((w - 2 * PAD) / (b.x1 - b.x0), (hh - 2 * PAD) / (b.y1 - b.y0));
      if (fit >= sc) break;
      sc = Math.max(0.3, fit * 0.98);
    }
    anchor = null;
    cam.ts = sc;
    cam.focus = n;
    const r = focusRange(n, sc);
    cam.tx = Math.max(r.x[0], Math.min(r.x[1], cam.tx));
    cam.ty = Math.max(r.y[0], Math.min(r.y[1], cam.ty));
    camWake();
  };
  const camApply = () => {
    if (!cam.s) { cam.s = cam.ts = homeScale(); }
    const [w, hh] = pxSize();
    clampCam(cam, cam.s, '');
    svg.setAttribute('viewBox', `${cam.x - w / cam.s / 2} ${cam.y - hh / cam.s / 2} ${w / cam.s} ${hh / cam.s}`);
  };
  // The view, for the floor behind the web (floor.js): the drawing point at the middle of
  // the web's area, the scale, and where that middle is on screen (without the tilt).
  window.skillsView = () => {
    const r = wrap.getBoundingClientRect();
    return { x: cam.x, y: cam.y, s: cam.s || homeScale(), cx: r.left + r.width / 2, cy: r.top + r.height / 2 };
  };
  // The view has weight: input only moves a target, and the view glides after it and
  // coasts to a stop (the feel of the Lenis smooth-scroll library).
  const GLIDE = 6.5;     // how quickly the view catches its target, per second
  let camLast = 0;
  let evx = 0;
  let evy = 0;
  let anchor = null;     // while zooming: the point under the pointer stays under it
  const camStep = (now) => {
    camRaf = 0;
    const dt = Math.min(0.05, camLast ? (now - camLast) / 1000 : 1 / 60);
    camLast = now;
    // Edge panning picks up speed and lets go of it gradually.
    const ke = 1 - Math.exp(-dt * 5);
    evx += (cam.vx - evx) * ke;
    evy += (cam.vy - evy) * ke;
    if (Math.abs(evx) < 0.5 && !cam.vx) evx = 0;
    if (Math.abs(evy) < 0.5 && !cam.vy) evy = 0;
    cam.tx += (evx / cam.ts) * dt;
    cam.ty += (evy / cam.ts) * dt;
    clampCam(cam, cam.ts, 't');
    const k = reduced ? 1 : 1 - Math.exp(-dt * GLIDE);
    cam.s += (cam.ts - cam.s) * k;
    if (anchor) {
      cam.x = anchor.wx - anchor.ox / cam.s;
      cam.y = anchor.wy - anchor.oy / cam.s;
    } else {
      cam.x += (cam.tx - cam.x) * k;
      cam.y += (cam.ty - cam.y) * k;
    }
    camApply();
    if (selected) placePop();
    const moving = evx || evy || cam.vx || cam.vy || Math.abs(cam.tx - cam.x) > 0.2 || Math.abs(cam.ty - cam.y) > 0.2 || Math.abs(cam.ts - cam.s) > 0.0005;
    if (moving) camRaf = requestAnimationFrame(camStep);
    else { camLast = 0; anchor = null; }
  };
  const camWake = () => { if (!camRaf) camRaf = requestAnimationFrame(camStep); };
  // Zoom about the pointer, so what is under it stays under it.
  const zoomAt = (clientX, clientY, factor) => {
    const r = svg.getBoundingClientRect();
    const ox = clientX - r.left - r.width / 2;
    const oy = clientY - r.top - r.height / 2;
    const next = Math.max(Math.min(fitScale(), READABLE), Math.min(2.4, cam.ts * factor));
    // The drawing point under the pointer right now is the one that stays put.
    anchor = { ox, oy, wx: cam.x + ox / cam.s, wy: cam.y + oy / cam.s };
    cam.tx = anchor.wx - ox / next;
    cam.ty = anchor.wy - oy / next;
    cam.ts = next;
    cam.touched = true;
    camWake();
  };
  wrap.addEventListener('wheel', (e) => {
    if (pop.contains(e.target)) return;
    e.preventDefault();
    // A trackpad pinch arrives as a wheel event with ctrl held: that zooms.
    if (e.ctrlKey || e.metaKey) { zoomAt(e.clientX, e.clientY, Math.exp(-e.deltaY * 0.012)); return; }
    // Two fingers on the trackpad (or a mouse wheel) slide the web around.
    const unit = e.deltaMode === 1 ? 32 : 1;
    const dx = (e.shiftKey && !e.deltaX ? e.deltaY : e.deltaX) * unit / cam.ts;
    const dy = (e.shiftKey && !e.deltaX ? 0 : e.deltaY) * unit / cam.ts;
    if (anchor) { cam.tx = cam.x; cam.ty = cam.y; anchor = null; }
    cam.tx += dx;
    cam.ty += dy;
    cam.touched = true;
    clampCam(cam, cam.ts, 't');
    camWake();
  }, { passive: false });
  // Safari reports a pinch as its own gesture events.
  let pinch = 1;
  wrap.addEventListener('gesturestart', (e) => { e.preventDefault(); pinch = e.scale; });
  wrap.addEventListener('gesturechange', (e) => {
    e.preventDefault();
    zoomAt(e.clientX, e.clientY, e.scale / pinch);
    pinch = e.scale;
  });
  // Resting the pointer near an edge of the web pans that way; the middle is a dead zone.
  const EDGE = 0.13;
  window.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const r = wrap.getBoundingClientRect();
    const inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top - 4 && e.clientY <= r.bottom;
    const push = (t) => (t < EDGE ? -((EDGE - t) / EDGE) : t > 1 - EDGE ? (t - (1 - EDGE)) / EDGE : 0);
    const overUi = e.target.closest && e.target.closest('.pop, select, button, a');
    cam.vx = inside && !overUi ? push((e.clientX - r.left) / r.width) * 900 : 0;
    cam.vy = inside && !overUi ? push((e.clientY - r.top) / r.height) * 700 : 0;
    if (cam.vx || cam.vy) camWake();
  }, { passive: true });
  document.addEventListener('pointerleave', () => { cam.vx = 0; cam.vy = 0; });
  window.addEventListener('blur', () => { cam.vx = 0; cam.vy = 0; });
  // Until the visitor has done something, the view sits at its target with no glide, so the
  // page does not drift into place while fonts and layout settle.
  let used = false;
  const snap = () => { cam.s = cam.ts; clampCam(cam, cam.ts, 't'); cam.x = cam.tx; cam.y = cam.ty; camApply(); };
  ['pointerdown', 'wheel', 'keydown'].forEach((ev) => window.addEventListener(ev, () => { used = true; }, { passive: true, capture: true }));
  const refit = () => { if (!cam.touched) cam.ts = homeScale(); if (!used) snap(); camWake(); };
  window.addEventListener('resize', refit);
  if (window.ResizeObserver) new ResizeObserver(refit).observe(wrap);
  const draw = (animate, ms) => {
    const from = new Map(all.map((n) => [n, { x: n.px ?? n.x, y: n.py ?? n.y }]));
    const h = layout();
    const H = Math.max(560, h + 110);
    const H0 = viewH || H;
    viewH = H;
    if (!cam.touched) cam.ts = homeScale();
    if (!used) { cam.s = cam.ts; cam.x = cam.tx; cam.y = cam.ty; }
    camWake();
    const start = performance.now();
    const dur = animate && !reduced ? ms || 420 : 0;
    cancelAnimationFrame(tween);
    const step = (t) => {
      const k = dur ? Math.min(1, (t - start) / dur) : 1;
      const e = 1 - (1 - k) ** 3;
      cam.h = H0 + (H - H0) * e;
      camApply();
      all.forEach((n) => {
        const vis = shown(n);
        // New nodes grow out of their parent.
        const src = n.hidden && n.parent ? { x: n.parent.x, y: n.parent.y } : from.get(n);
        n.px = src.x + (n.x - src.x) * e;
        n.py = src.y + (n.y - src.y) * e;
        n.el.setAttribute('transform', `translate(${n.px} ${n.py})`);
        n.el.style.display = vis ? '' : 'none';
        n.el.style.opacity = vis && n.hidden ? String(e) : '';
      });
      all.forEach((n) => {
        if (!n.link) return;
        n.link.style.display = shown(n) ? '' : 'none';
        const par = n.parent;
        // Links out of a sub-skill start after its label, not through it.
        const off = par.depth >= 2 ? (par.side === 'left' ? -1 : 1) * (par.labelW + 28) : 0;
        n.link.setAttribute('d', curve({ x: par.px + off, y: par.py }, { x: n.px, y: n.py }));
      });
      if (k < 1) tween = requestAnimationFrame(step);
      else {
        all.forEach((n) => { n.hidden = !shown(n); n.el.style.opacity = ''; });
        if (selected) placePop();
      }
    };
    tween = requestAnimationFrame(step);
  };

  // ---------- State: one selected skill, or a filter ----------
  let selected = null;
  const filter = { project: null, level: null, q: '' };
  const filtering = () => filter.project || filter.level || filter.q;
  const matches = (n) => !n.kids.length
    && (!filter.project || (n.d.use || []).includes(filter.project))
    && (!filter.level || n.d.r === filter.level)
    // A search matches a skill by its own name or by the name of the group it sits in.
    && (!filter.q || lineage(n).some((p) => p.depth > 1 && p.d.n.toLowerCase().includes(filter.q)));

  const paint = () => {
    let lit = null;
    if (selected) lit = new Set([...lineage(selected), ...selected.kids]);
    else if (filtering()) lit = new Set(all.filter(matches).flatMap(lineage));
    svg.parentElement.classList.toggle('dimming', Boolean(lit));
    all.forEach((n) => {
      const on = Boolean(lit && lit.has(n));
      n.el.classList.toggle('lit', on);
      n.el.classList.toggle('sel', n === selected);
      if (n.link) n.link.classList.toggle('lit', on);
      if (n.li) n.li.classList.toggle('off', Boolean(filtering()) && !(lit && lit.has(n)));
    });
    // Phone list: open the groups that hold a match.
    if (filtering() && lit) all.forEach((n) => { if (n.li && n.li.tagName === 'DETAILS') n.li.open = lit.has(n); });
  };

  const meter = (v) => {
    if (!v) return '<p class="label">Unrated</p>';
    const full = Math.round(v);
    return `<p class="meter" aria-label="Level ${full} of 5"><span class="bars">${[1, 2, 3, 4, 5].map((i) => `<i${i <= full ? ' class="on"' : ''}></i>`).join('')}</span><span class="label">Lv ${Number.isInteger(v) ? v : v.toFixed(1)} · ${levelName(v)}</span></p>`;
  };

  const placePop = () => {
    if (!selected) return;
    const r = selected.el.getBoundingClientRect();
    const w = wrap.getBoundingClientRect();
    const left = selected.side === 'left';
    let x;
    if (selected.open && selected.kids.length && selected.depth > 1) {
      // Its sub-skills fan out to one side, so the dropdown goes on the other, toward the centre.
      const c = selected.el.querySelector('circle').getBoundingClientRect();
      pop.style.top = `${c.top - w.top - 12}px`;
      x = left ? c.right - w.left + 14 : c.left - w.left - pop.offsetWidth - 14;
    } else {
      pop.style.top = `${r.bottom - w.top + 8}px`;
      x = left ? r.right - w.left - pop.offsetWidth : r.left - w.left;
    }
    pop.style.left = `${Math.max(0, Math.min(x, w.width - pop.offsetWidth))}px`;
    // Never let the card hang off the bottom of the window.
    const top = parseFloat(pop.style.top);
    const room = Math.min(w.height, window.innerHeight - w.top) - pop.offsetHeight - 10;
    pop.style.top = `${Math.max(0, Math.min(top, room))}px`;
  };

  const projectLinks = (n) => usesOf(n).map((u) => {
    const p = PROJ[u];
    const did = n.d.note && n.d.note[u];
    return `<li><a class="proj" href="${p.href}">${p.img ? `<img src="${p.img}" alt="">` : '<i class="noimg"></i>'}<span>${p.title}${did ? `<small>${did}</small>` : ''}</span></a></li>`;
  }).join('');

  const openPop = (n) => {
    const path = lineage(n).reverse().slice(1, -1).map((p) => p.d.n).join(' / ') || 'Branch';
    const uses = projectLinks(n);
    pop.innerHTML = `<p class="label"><i class="dot b-${n.b}"></i>${path}</p>
      <h3>${n.d.n}</h3>
      ${n.depth > 1 ? meter(n.level) : ''}
      ${n.d.r ? `<p class="muted small">${LEVELS[n.d.r].what}.</p>` : ''}
      ${n.kids.length && n.depth > 1 ? `<p class="muted small">Average of its ${leaves(n).length} skills.</p>` : ''}
      ${uses ? `<p class="label">Used in</p><ul>${uses}</ul>` : ''}`;
    pop.hidden = false;
    placePop();
  };

  const select = (n) => {
    selected = n && n !== root ? n : null;
    if (selected) openPop(selected);
    else {
      pop.hidden = true;
      if (cam.focus) {
        cam.focus = null;
        if (!cam.touched) cam.ts = homeScale();
        camWake();
      }
    }
    paint();
  };

  // ---------- Hover preview: a folded skill's sub-skills fan out, faded ----------
  const FAN = 34;
  let peeking = null;
  let peekAmt = 0;
  let peekGoal = 0;
  let peekRaf = 0;
  let peekTimer = 0;
  let fanMid = 0;
  // The preview fans out beside its skill. If an open group already sits in that column,
  // the fan slides up or down to the nearest clear space instead of covering it.
  const fanPlace = (n) => {
    const half = ((n.kids.length - 1) * FAN) / 2 + 22;
    let mid = n.py;
    const taken = all.filter((o) => o.depth > 1 && o.open && o.kids.length && o.side === n.side && o !== n && shown(o))
      .map((o) => [Math.min(...o.kids.map((k) => k.y)) - 22, Math.max(...o.kids.map((k) => k.y)) + 22, o.y]);
    // Try the skill's own height, then just above and just below each open group, and take
    // the closest spot that is clear of all of them.
    const clear = (m) => taken.every(([a, b]) => m + half <= a + 0.5 || m - half >= b - 0.5);
    const spots = [mid, ...taken.flatMap(([a, b]) => [a - half, b + half])].filter(clear);
    if (spots.length) mid = spots.reduce((best, m) => (Math.abs(m - n.py) < Math.abs(best - n.py) ? m : best));
    fanMid = mid;
  };
  const fanSpot = (n, k, i) => ({
    x: (n.side === 'left' ? -1 : 1) * X[Math.min(k.depth, X.length - 1)],
    y: fanMid + (i - (n.kids.length - 1) / 2) * FAN,
  });
  const peekDraw = () => {
    const n = peeking;
    if (!n) return;
    const e = 1 - (1 - peekAmt) ** 3;
    const off = (n.side === 'left' ? -1 : 1) * (n.labelW + 28);
    n.kids.forEach((k, i) => {
      const to = fanSpot(n, k, i);
      k.px = n.px + off + (to.x - n.px - off) * e;
      k.py = n.py + (to.y - n.py) * e;
      k.el.setAttribute('transform', `translate(${k.px} ${k.py})`);
      k.el.style.display = '';
      k.el.style.opacity = String(0.42 * e);
      k.el.classList.add('ghost');
      k.link.style.display = '';
      k.link.style.opacity = String(0.6 * e);
      k.link.setAttribute('d', curve({ x: n.px + off, y: n.py }, { x: k.px, y: k.py }));
    });
  };
  const peekClear = (n, keep) => {
    n.kids.forEach((k) => {
      k.el.classList.remove('ghost');
      k.el.style.opacity = '';
      k.link.style.opacity = '';
      if (!keep) { k.el.style.display = 'none'; k.link.style.display = 'none'; }
    });
  };
  const peekStep = () => {
    peekAmt += (peekGoal - peekAmt) * 0.22;
    if (Math.abs(peekGoal - peekAmt) < 0.01) peekAmt = peekGoal;
    peekDraw();
    if (peekAmt !== peekGoal) { peekRaf = requestAnimationFrame(peekStep); return; }
    if (!peekGoal && peeking) { peekClear(peeking); peeking = null; }
  };
  const peek = (n) => {
    clearTimeout(peekTimer);
    // Moving onto one of the faded sub-skills keeps the preview open.
    if (peeking && n && n.parent === peeking) { peekGoal = 1; return; }
    if (peeking === n && n) { peekGoal = 1; cancelAnimationFrame(peekRaf); peekRaf = requestAnimationFrame(peekStep); return; }
    if (peeking && peeking !== n) { peekClear(peeking); peeking = null; peekAmt = 0; }
    if (!n || n.open || !n.kids.length || n.depth < 2 || reduced) { peekGoal = 0; return; }
    peeking = n;
    peekAmt = 0;
    peekGoal = 1;
    fanPlace(n);
    peekDraw();
    cancelAnimationFrame(peekRaf);
    peekRaf = requestAnimationFrame(peekStep);
  };
  const unpeek = (n) => {
    if (peeking !== n && !(peeking && n.parent === peeking)) return;
    clearTimeout(peekTimer);
    peekTimer = setTimeout(() => {
      peekGoal = 0;
      cancelAnimationFrame(peekRaf);
      peekRaf = requestAnimationFrame(peekStep);
    }, 280);
  };
  // A real expand takes over from the preview: the sub-skills carry on from where they are.
  const peekCommit = (n) => {
    clearTimeout(peekTimer);
    cancelAnimationFrame(peekRaf);
    if (peeking !== n) { if (peeking) { peekClear(peeking); peeking = null; } peekAmt = 0; return; }
    peekClear(n, true);
    n.kids.forEach((k) => { k.hidden = false; });
    peeking = null;
    peekAmt = 0;
    peekGoal = 0;
  };

  const activate = (n) => {
    if (n === root) { home(); return; }
    peekCommit(n);
    const again = selected === n;
    if (n.kids.length && n.depth > 1) {
      n.open = again ? !n.open : true;
    }
    draw(true);
    select(again && !n.open ? null : again && !n.kids.length ? null : n);
    // Bring the skill, whatever it opened and its card into view.
    if (selected === n) keepInView(n);
    else if (n.open) { keepInView(n); cam.focus = null; }
  };
  // The centre dot: back to the starting view, or from the starting view, open everything.
  const home = () => {
    const groups = all.filter((n) => n.depth > 1 && n.kids.length);
    const atHome = !selected && !filtering() && !cam.touched && !groups.some((n) => n.open)
      && Math.abs(cam.tx) < 2 && Math.abs(cam.ty) < 2;
    if (peeking) { peekClear(peeking); peeking = null; peekAmt = 0; peekGoal = 0; }
    filter.project = null;
    filter.level = null;
    filter.q = '';
    applyFilter();
    if (atHome) {
      groups.forEach((n) => { n.open = true; });
      draw(true);
    }
  };
  all.forEach((n) => {
    n.el.addEventListener('click', (e) => {
      e.stopPropagation();
      // A faded sub-skill: its group opens for real and the card is for the sub-skill itself.
      if (n.el.classList.contains('ghost')) { peekCommit(n.parent); n.parent.open = true; }
      activate(n);
    });
    n.el.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse' && !filtering()) peek(n); });
    n.el.addEventListener('pointerleave', () => unpeek(n));
    n.el.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); activate(n); }
    });
  });
  document.addEventListener('click', (e) => { if (!pop.contains(e.target) && !bar.contains(e.target)) select(null); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') select(null); });
  window.addEventListener('resize', placePop);

  // ---------- Filters: two dropdowns in the page header ----------
  // Phones get the folding list, so the hint there is about tapping, not the web's gestures.
  const HINT = window.matchMedia('(max-width: 860px)').matches
    ? 'Tap an area to open it. Each skill shows my level and where I used it.'
    : 'Click a skill for my level and where I used it. Bigger dot, higher level. Two fingers or a screen edge to move, pinch to zoom. Click Eddi to reset.';
  bar.innerHTML = `
    <label class="fsel ffind"><span class="label">Find</span><input type="search" placeholder="Search skills" autocomplete="off" spellcheck="false"></label>
    <label class="fsel"><span class="label">Project</span><select data-f="project"><option value="">All projects</option>${window.FILTER_PROJECTS.map((id) => `<option value="${id}">${PROJ[id].title}</option>`).join('')}</select></label>
    <label class="fsel"><span class="label">Level</span><select data-f="level"><option value="">Any level</option>${[5, 4, 3, 2, 1].map((lv) => `<option value="${lv}">Lv ${lv} · ${LEVELS[lv].name}</option>`).join('')}</select></label>
    <button type="button" class="fclear" hidden>Clear</button>`;
  const note = document.querySelector('.fnote');
  const clearBtn = bar.querySelector('.fclear');
  const selProject = bar.querySelector('[data-f="project"]');
  const selLevel = bar.querySelector('[data-f="level"]');
  const find = bar.querySelector('input');
  note.textContent = HINT;
  const applyFilter = () => {
    if (peeking) { peekClear(peeking); peeking = null; peekAmt = 0; peekGoal = 0; }
    selProject.value = filter.project || '';
    selLevel.value = filter.level || '';
    if (find.value.trim().toLowerCase() !== filter.q) find.value = filter.q;
    find.classList.toggle('on', Boolean(filter.q));
    selProject.classList.toggle('on', Boolean(filter.project));
    selLevel.classList.toggle('on', Boolean(filter.level));
    clearBtn.hidden = !filtering();
    selected = null;
    pop.hidden = true;
    if (filtering()) {
      const hit = all.filter(matches);
      const keep = new Set(hit.flatMap(lineage));
      all.forEach((n) => { if (n.depth > 1 && n.kids.length) n.open = keep.has(n); });
      const what = [filter.q && `“${find.value.trim()}”`, filter.project && PROJ[filter.project].title, filter.level && `Lv ${filter.level} · ${LEVELS[filter.level].name}`].filter(Boolean).join(', ');
      note.textContent = hit.length ? `${hit.length} ${hit.length === 1 ? 'skill' : 'skills'} lit up: ${what}.` : `No skills match ${what}.`;
    } else {
      all.forEach((n) => { if (n.depth > 1) n.open = false; });
      note.textContent = HINT;
    }
    anchor = null;
    cam.touched = false;
    cam.tx = 0;
    cam.ty = 0;
    draw(true);
    paint();
  };
  selProject.addEventListener('change', () => { filter.project = selProject.value || null; applyFilter(); });
  selLevel.addEventListener('change', () => { filter.level = Number(selLevel.value) || null; applyFilter(); });
  clearBtn.addEventListener('click', () => { filter.project = null; filter.level = null; filter.q = ''; applyFilter(); });
  let findTimer = 0;
  find.addEventListener('input', () => {
    clearTimeout(findTimer);
    findTimer = setTimeout(() => { filter.q = find.value.trim().toLowerCase(); applyFilter(); }, 160);
  });
  find.addEventListener('keydown', (e) => { e.stopPropagation(); });

  // ---------- Phone list ----------
  const build = (n) => {
    let el;
    if (n.kids.length) {
      el = document.createElement('details');
      el.className = `b-${n.b}${n.depth === 1 ? ' glass' : ''}`;
      const s = document.createElement('summary');
      s.innerHTML = `${n.d.n}${n.depth > 1 && n.level ? ` <span class="lv-tag">Lv ${n.level.toFixed(1)}</span>` : ''}`;
      el.append(s, ...n.kids.map(build));
    } else {
      el = document.createElement('div');
      el.className = 'leaf';
      const uses = usesOf(n).map((u) => `<a href="${PROJ[u].href}">${PROJ[u].title}</a>${n.d.note && n.d.note[u] ? `<small>${n.d.note[u]}</small>` : ''}`).join('');
      el.innerHTML = `<span>${n.d.n}${n.d.r ? ` <span class="lv-tag">Lv ${n.d.r} · ${levelName(n.d.r)}</span>` : ''}</span>${uses ? `<div class="uses">${uses}</div>` : ''}`;
    }
    n.li = el;
    return el;
  };
  list.append(...root.kids.map(build));

  all.forEach((n) => { n.hidden = !shown(n); });
  draw(false);
  // Label widths change once the web font arrives.
  if (document.fonts) {
    document.fonts.ready.then(() => {
      all.forEach((n) => {
        const was = n.el.style.display;
        n.el.style.display = '';
        measure(n);
        n.el.style.display = was;
      });
      draw(false);
    });
  }

  // ---------- Depth: the web tilts and slides a little with the pointer ----------
  if (!reduced && window.matchMedia('(hover: hover)').matches) {
    const web = document.querySelector('.web');
    let tx = 0;
    let ty = 0;
    let cx = 0;
    let cy = 0;
    let moving = false;
    const tilt = () => {
      cx += (tx - cx) * 0.08;
      cy += (ty - cy) * 0.08;
      web.style.transform = `perspective(1600px) rotateY(${(cx * 5).toFixed(3)}deg) rotateX(${(-cy * 4).toFixed(3)}deg) translate3d(${(-cx * 14).toFixed(2)}px, ${(-cy * 10).toFixed(2)}px, 0)`;
      // The lines sit a little behind the dots and labels, so the layers slide apart.
      gLinks.style.transform = `translate(${(cx * 10).toFixed(2)}px, ${(cy * 7).toFixed(2)}px)`;
      root.el.style.translate = `${(-cx * 8).toFixed(2)}px ${(-cy * 6).toFixed(2)}px`;
      if (selected) placePop();
      if (Math.abs(tx - cx) + Math.abs(ty - cy) > 0.002) requestAnimationFrame(tilt);
      else moving = false;
    };
    window.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      tx = (e.clientX / window.innerWidth) * 2 - 1;
      ty = (e.clientY / window.innerHeight) * 2 - 1;
      if (!moving) { moving = true; requestAnimationFrame(tilt); }
    }, { passive: true });
  }

  // Deep link: skills.html?project=drone opens with that filter on.
  const want = new URLSearchParams(location.search).get('project');
  if (want && PROJ[want]) { filter.project = want; applyFilter(); }
})();
