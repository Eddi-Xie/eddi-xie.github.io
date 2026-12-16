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
    n.el = g;
    gNodes.append(g);
    if (n.parent) {
      const p = document.createElementNS(NS, 'path');
      p.setAttribute('class', `link b-${n.b}`);
      n.link = p;
      gLinks.append(p);
    }
  });
  all.forEach((n) => { n.labelW = n.el.querySelector('text').getComputedTextLength(); });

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
  const cam = { x: 0, y: 0, s: 0, tx: 0, ty: 0, ts: 0, h: 560, touched: false, vx: 0, vy: 0 };
  let camRaf = 0;
  const pxSize = () => { const r = svg.getBoundingClientRect(); return [Math.max(r.width, 1), Math.max(r.height, 1)]; };
  const fitScale = () => { const [w, hh] = pxSize(); return Math.min(w / WIDE, hh / (viewH || 560)); };
  const homeScale = () => Math.min(1.15, Math.max(fitScale(), READABLE));
  const clampCam = (c, sc, key) => {
    const [w, hh] = pxSize();
    const mx = Math.max(0, (WIDE - w / sc) / 2 + 40);
    const my = Math.max(0, (cam.h - hh / sc) / 2 + 40);
    c[key + 'x'] = Math.max(-mx, Math.min(mx, c[key + 'x']));
    c[key + 'y'] = Math.max(-my, Math.min(my, c[key + 'y']));
  };
  const camApply = () => {
    if (!cam.s) { cam.s = cam.ts = homeScale(); }
    const [w, hh] = pxSize();
    clampCam(cam, cam.s, '');
    svg.setAttribute('viewBox', `${cam.x - w / cam.s / 2} ${cam.y - hh / cam.s / 2} ${w / cam.s} ${hh / cam.s}`);
  };
  const camStep = () => {
    camRaf = 0;
    cam.tx += cam.vx / cam.ts / 60;
    cam.ty += cam.vy / cam.ts / 60;
    clampCam(cam, cam.ts, 't');
    cam.x += (cam.tx - cam.x) * 0.18;
    cam.y += (cam.ty - cam.y) * 0.18;
    cam.s += (cam.ts - cam.s) * 0.18;
    camApply();
    if (selected) placePop();
    const moving = cam.vx || cam.vy || Math.abs(cam.tx - cam.x) > 0.3 || Math.abs(cam.ty - cam.y) > 0.3 || Math.abs(cam.ts - cam.s) > 0.0008;
    if (moving) camRaf = requestAnimationFrame(camStep);
  };
  const camWake = () => { if (!camRaf) camRaf = requestAnimationFrame(camStep); };
  // Zoom about the pointer, so what is under it stays under it.
  const zoomAt = (clientX, clientY, factor) => {
    const r = svg.getBoundingClientRect();
    const ox = clientX - r.left - r.width / 2;
    const oy = clientY - r.top - r.height / 2;
    const next = Math.max(Math.min(fitScale(), READABLE), Math.min(2.4, cam.ts * factor));
    cam.tx += ox / cam.ts - ox / next;
    cam.ty += oy / cam.ts - oy / next;
    cam.ts = next;
    cam.touched = true;
    camWake();
  };
  wrap.addEventListener('wheel', (e) => {
    if (pop.contains(e.target)) return;
    e.preventDefault();
    // A pinch arrives as a wheel event with ctrl held; it moves in smaller steps.
    zoomAt(e.clientX, e.clientY, Math.exp(-e.deltaY * (e.ctrlKey ? 0.012 : 0.0022)));
  }, { passive: false });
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
  window.addEventListener('resize', () => { if (!cam.touched) cam.ts = homeScale(); camWake(); });
  const draw = (animate) => {
    const from = new Map(all.map((n) => [n, { x: n.px ?? n.x, y: n.py ?? n.y }]));
    const h = layout();
    const H = Math.max(560, h + 110);
    const H0 = viewH || H;
    viewH = H;
    if (!cam.touched) cam.ts = homeScale();
    camWake();
    const start = performance.now();
    const dur = animate && !reduced ? 420 : 0;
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
  const filter = { project: null, level: null };
  const filtering = () => filter.project || filter.level;
  const matches = (n) => !n.kids.length
    && (!filter.project || (n.d.use || []).includes(filter.project))
    && (!filter.level || n.d.r === filter.level);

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
  };

  const projectLinks = (n) => usesOf(n).map((u) => {
    const p = PROJ[u];
    return `<li><a class="proj" href="${p.href}">${p.img ? `<img src="${p.img}" alt="">` : '<i class="noimg"></i>'}<span>${p.title}</span></a></li>`;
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
    if (selected) openPop(selected); else pop.hidden = true;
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
    taken.forEach(([a, b, at]) => {
      if (mid + half > a && mid - half < b) mid = n.py < at ? a - half : b + half;
    });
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
    if (n === root) { select(null); return; }
    peekCommit(n);
    const again = selected === n;
    if (n.kids.length && n.depth > 1) {
      n.open = again ? !n.open : true;
      // One open group per side, so the web stays readable at screen size.
      if (n.open) all.forEach((o) => { if (o !== n && o.depth > 1 && o.kids.length && o.side === n.side) o.open = false; });
    }
    draw(true);
    select(again && !n.open ? null : again && !n.kids.length ? null : n);
    // Bring the skill and whatever it opened into view.
    const pts = [n, ...(n.open ? n.kids : [])];
    const [w, hh] = pxSize();
    const halfW = w / cam.ts / 2 - 240;
    const halfH = hh / cam.ts / 2 - 60;
    const x0 = Math.min(...pts.map((p) => p.x));
    const x1 = Math.max(...pts.map((p) => p.x));
    const y0 = Math.min(...pts.map((p) => p.y));
    const y1 = Math.max(...pts.map((p) => p.y));
    if (halfW > 0) cam.tx = Math.max(x1 - halfW, Math.min(x0 + halfW, cam.tx));
    if (halfH > 0) cam.ty = Math.max(y1 - halfH, Math.min(y0 + halfH, cam.ty));
    camWake();
  };
  all.forEach((n) => {
    // Clicking a faded sub-skill opens its group for real.
    n.el.addEventListener('click', (e) => { e.stopPropagation(); activate(n.el.classList.contains('ghost') ? n.parent : n); });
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
  const HINT = 'Click a skill for my level and where I used it. Scroll to zoom, move to an edge to pan.';
  bar.innerHTML = `
    <label class="fsel"><span class="label">Project</span><select data-f="project"><option value="">All projects</option>${window.FILTER_PROJECTS.map((id) => `<option value="${id}">${PROJ[id].title}</option>`).join('')}</select></label>
    <label class="fsel"><span class="label">Level</span><select data-f="level"><option value="">Any level</option>${[5, 4, 3, 2, 1].map((lv) => `<option value="${lv}">Lv ${lv} · ${LEVELS[lv].name}</option>`).join('')}</select></label>
    <button type="button" class="fclear" hidden>Clear</button>`;
  const note = document.querySelector('.fnote');
  const clearBtn = bar.querySelector('.fclear');
  const selProject = bar.querySelector('[data-f="project"]');
  const selLevel = bar.querySelector('[data-f="level"]');
  note.textContent = HINT;
  const applyFilter = () => {
    if (peeking) { peekClear(peeking); peeking = null; peekAmt = 0; peekGoal = 0; }
    selProject.value = filter.project || '';
    selLevel.value = filter.level || '';
    selProject.classList.toggle('on', Boolean(filter.project));
    selLevel.classList.toggle('on', Boolean(filter.level));
    clearBtn.hidden = !filtering();
    selected = null;
    pop.hidden = true;
    if (filtering()) {
      const hit = all.filter(matches);
      const keep = new Set(hit.flatMap(lineage));
      all.forEach((n) => { if (n.depth > 1 && n.kids.length) n.open = keep.has(n); });
      const what = [filter.project && PROJ[filter.project].title, filter.level && `Lv ${filter.level} · ${LEVELS[filter.level].name}`].filter(Boolean).join(', ');
      note.textContent = hit.length ? `${hit.length} skills lit up: ${what}.` : `No skills match ${what}.`;
    } else {
      all.forEach((n) => { if (n.depth > 1) n.open = false; });
      note.textContent = HINT;
    }
    cam.touched = false;
    cam.tx = 0;
    cam.ty = 0;
    draw(true);
    paint();
  };
  selProject.addEventListener('change', () => { filter.project = selProject.value || null; applyFilter(); });
  selLevel.addEventListener('change', () => { filter.level = Number(selLevel.value) || null; applyFilter(); });
  clearBtn.addEventListener('click', () => { filter.project = null; filter.level = null; applyFilter(); });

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
      const uses = usesOf(n).map((u) => `<a href="${PROJ[u].href}">${PROJ[u].title}</a>`).join('');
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
        n.labelW = n.el.querySelector('text').getComputedTextLength();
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
