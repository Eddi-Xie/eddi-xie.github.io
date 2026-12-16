// Skills web: a mind map with me in the middle and three branches on each side.
// - Sub-skills stay folded until clicked.
// - Clicking a skill opens a dropdown with my level and the projects that used it.
// - The chips above the web filter it: pick a project to light up the skills it used,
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
  const ROW = 42;
  const GAP = 26;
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
  const draw = (animate) => {
    const from = new Map(all.map((n) => [n, { x: n.px ?? n.x, y: n.py ?? n.y }]));
    const h = layout();
    const H = Math.max(560, h + 140);
    svg.setAttribute('viewBox', `-880 ${-H / 2} 1760 ${H}`);
    const start = performance.now();
    const dur = animate && !reduced ? 420 : 0;
    cancelAnimationFrame(tween);
    const step = (t) => {
      const k = dur ? Math.min(1, (t - start) / dur) : 1;
      const e = 1 - (1 - k) ** 3;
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

  const activate = (n) => {
    if (n === root) { select(null); return; }
    const again = selected === n;
    if (n.kids.length && n.depth > 1) n.open = again ? !n.open : true;
    draw(true);
    select(again && !n.open ? null : again && !n.kids.length ? null : n);
  };
  all.forEach((n) => {
    n.el.addEventListener('click', (e) => { e.stopPropagation(); activate(n); });
    n.el.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); activate(n); }
    });
  });
  document.addEventListener('click', (e) => { if (!pop.contains(e.target) && !bar.contains(e.target)) select(null); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') select(null); });
  window.addEventListener('resize', placePop);

  // ---------- Filter chips ----------
  const dotSize = (lv) => 2 * (4 + 1.7 * lv) * 0.62;
  bar.innerHTML = `
    <div class="frow"><span class="label">Projects</span>${window.FILTER_PROJECTS.map((id) => `<button type="button" class="fchip" data-project="${id}" aria-pressed="false">${PROJ[id].title}</button>`).join('')}</div>
    <div class="frow"><span class="label">Level</span>${[1, 2, 3, 4, 5].map((lv) => `<button type="button" class="fchip lv" data-level="${lv}" aria-pressed="false" title="${LEVELS[lv].what}"><i style="width:${dotSize(lv)}px;height:${dotSize(lv)}px"></i>Lv ${lv} · ${LEVELS[lv].name}</button>`).join('')}<button type="button" class="fchip clear" hidden>Clear</button></div>
    <p class="fnote muted small" role="status" aria-live="polite">Dot size shows my level. Pick a project or a level to light up its skills.</p>`;
  const note = bar.querySelector('.fnote');
  const clearBtn = bar.querySelector('.clear');
  const applyFilter = () => {
    bar.querySelectorAll('[data-project]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.project === filter.project)));
    bar.querySelectorAll('[data-level]').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.level) === filter.level)));
    clearBtn.hidden = !filtering();
    selected = null;
    pop.hidden = true;
    if (filtering()) {
      const hit = all.filter(matches);
      const keep = new Set(hit.flatMap(lineage));
      all.forEach((n) => { if (n.depth > 1 && n.kids.length) n.open = keep.has(n); });
      const what = [filter.project && PROJ[filter.project].title, filter.level && `Lv ${filter.level} · ${LEVELS[filter.level].name}`].filter(Boolean).join(', ');
      note.textContent = hit.length ? `${hit.length} skills: ${what}.` : `No skills match ${what}.`;
    } else {
      all.forEach((n) => { if (n.depth > 1) n.open = false; });
      note.textContent = 'Dot size shows my level. Pick a project or a level to light up its skills.';
    }
    draw(true);
    paint();
  };
  bar.addEventListener('click', (e) => {
    const b = e.target.closest('.fchip');
    if (!b) return;
    if (b.dataset.project) filter.project = filter.project === b.dataset.project ? null : b.dataset.project;
    else if (b.dataset.level) filter.level = filter.level === Number(b.dataset.level) ? null : Number(b.dataset.level);
    else { filter.project = null; filter.level = null; }
    applyFilter();
  });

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

  // Deep link: skills.html?project=drone opens with that filter on.
  const want = new URLSearchParams(location.search).get('project');
  if (want && PROJ[want]) { filter.project = want; applyFilter(); }
})();
