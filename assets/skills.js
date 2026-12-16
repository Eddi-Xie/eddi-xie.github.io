// Skills web: a mind map with me in the middle and three branches on each side.
// Sub-skills stay folded until clicked; clicking a skill opens a dropdown of the projects
// that used it. On phones the same data becomes a folding list. Data: assets/skills-data.js.
(() => {
  const DATA = window.SKILLS;
  const PROJ = window.PROJECTS;
  const svg = document.querySelector('.web svg');
  const wrap = document.querySelector('.web-wrap');
  const pop = document.querySelector('.pop');
  const list = document.querySelector('.web-list');
  if (!DATA || !svg) return;
  const NS = 'http://www.w3.org/2000/svg';
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Build the tree.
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

  const X = [0, 190, 380, 610];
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
      root.kids.filter((n) => n.side === side).forEach((b, i) => { if (i) y += GAP; place(b); });
      const h = y - ROW;
      root.kids.filter((n) => n.side === side).forEach(function shift(n) {
        n.y -= h / 2;
        visibleKids(n).forEach(shift);
      });
      maxH = Math.max(maxH, h);
    });
    return maxH;
  };

  // Elements.
  const gLinks = document.createElementNS(NS, 'g');
  const gNodes = document.createElementNS(NS, 'g');
  svg.append(gLinks, gNodes);
  all.forEach((n) => {
    const g = document.createElementNS(NS, 'g');
    const cls = ['node', `l${n.depth}`, `b-${n.b}`];
    if (n === root) cls.push('root');
    if (n.kids.length && n !== root) cls.push('has-kids');
    g.setAttribute('class', cls.join(' '));
    g.setAttribute('tabindex', '0');
    g.setAttribute('role', 'button');
    const label = n.d.n + (n.kids.length && n.depth > 1 ? `, ${n.kids.length} more` : '');
    g.setAttribute('aria-label', label);
    const c = document.createElementNS(NS, 'circle');
    c.setAttribute('r', n === root ? 58 : n.depth === 1 ? 13 : 8);
    const t = document.createElementNS(NS, 'text');
    t.textContent = n.d.n + (n.kids.length && n.depth > 1 ? `  +${n.kids.length}` : '');
    if (n === root) {
      t.setAttribute('text-anchor', 'middle');
      t.setAttribute('dy', '14');
    } else {
      const left = n.side === 'left';
      if (n.depth === 1) {
        t.setAttribute('text-anchor', 'middle');
        t.setAttribute('dy', '-24');
      } else {
        t.setAttribute('text-anchor', left ? 'end' : 'start');
        t.setAttribute('dx', left ? -16 : 16);
        t.setAttribute('dy', '6');
      }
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
  if (root.el) root.el.setAttribute('aria-label', 'Eddi');
  all.forEach((n) => { n.labelW = n.el.querySelector('text').getComputedTextLength(); });

  // Draw, with a short tween between layouts.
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
    svg.setAttribute('viewBox', `-830 ${-H / 2} 1660 ${H}`);
    const start = performance.now();
    const dur = animate && !reduced ? 420 : 0;
    cancelAnimationFrame(tween);
    const step = (t) => {
      const k = dur ? Math.min(1, (t - start) / dur) : 1;
      const e = 1 - (1 - k) ** 3;
      all.forEach((n) => {
        const f = from.get(n);
        const vis = shown(n);
        // New nodes grow out of their parent.
        const src = f.x === undefined || n.hidden ? (n.parent ? { x: n.parent.x, y: n.parent.y } : n) : f;
        n.px = src.x + (n.x - src.x) * e;
        n.py = src.y + (n.y - src.y) * e;
        n.el.setAttribute('transform', `translate(${n.px} ${n.py})`);
        n.el.style.display = vis ? '' : 'none';
        n.el.style.opacity = vis ? String(n.hidden ? e : 1) : '0';
      });
      all.forEach((n) => {
        if (!n.link) return;
        n.link.style.display = shown(n) ? '' : 'none';
        const par = n.parent;
        // Links out of a sub-skill start after its label, not through it.
        const off = par.depth >= 2 ? (par.side === 'left' ? -1 : 1) * (par.labelW + 24) : 0;
        n.link.setAttribute('d', curve({ x: par.px + off, y: par.py }, { x: n.px, y: n.py }));
      });
      if (k < 1) tween = requestAnimationFrame(step);
      else all.forEach((n) => { n.hidden = !shown(n); });
      if (pop.dataset.for && k === 1) placePop();
    };
    tween = requestAnimationFrame(step);
  };

  // Selection and the projects dropdown.
  let selected = null;
  const lineage = (n) => { const out = []; for (let p = n; p; p = p.parent) out.push(p); return out; };
  const usesOf = (n) => {
    const set = new Set(n.d.use || []);
    if (!set.size) n.kids.forEach((k) => (k.d.use || []).forEach((u) => set.add(u)));
    return [...set];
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
  const openPop = (n) => {
    const uses = usesOf(n);
    const kids = n.kids.length ? `<p class="label">${n.kids.length} sub-skills ${n.open ? 'shown' : 'folded'}</p>` : '';
    pop.innerHTML = `<p class="label"><i class="dot b-${n.b}"></i>${lineage(n).reverse().slice(1, -1).map((p) => p.d.n).join(' / ') || 'Branch'}</p>
      <h3>${n.d.n}</h3>${kids}
      ${uses.length ? `<p class="label">Used in</p><ul>${uses.map((u) => {
    const p = PROJ[u];
    return `<li><a class="proj" href="${p.href}">${p.img ? `<img src="${p.img}" alt="">` : '<i class="noimg"></i>'}<span>${p.title}</span></a></li>`;
  }).join('')}</ul>` : '<p class="muted">From coursework so far; a project is next.</p>'}`;
    pop.hidden = false;
    pop.dataset.for = n.id;
    placePop();
  };
  const closePop = () => { pop.hidden = true; delete pop.dataset.for; };

  const select = (n) => {
    all.forEach((m) => { m.el.classList.remove('sel', 'lit'); if (m.link) m.link.classList.remove('lit'); });
    const svgWrap = svg.parentElement;
    if (!n || n === root) { selected = null; svgWrap.classList.remove('dimming'); closePop(); return; }
    selected = n;
    svgWrap.classList.add('dimming');
    n.el.classList.add('sel');
    const lit = new Set([...lineage(n), ...n.kids]);
    lit.forEach((m) => { m.el.classList.add('lit'); if (m.link) m.link.classList.add('lit'); });
    openPop(n);
  };

  const activate = (n) => {
    if (n === root) { select(null); return; }
    if (n.kids.length && n.depth > 1) n.open = !n.open || selected !== n;
    if (n.depth === 1) n.open = true;
    draw(true);
    if (selected === n && !n.kids.length) select(null);
    else select(n);
  };
  all.forEach((n) => {
    n.el.addEventListener('click', (e) => { e.stopPropagation(); activate(n); });
    n.el.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); activate(n); }
    });
  });
  document.addEventListener('click', (e) => { if (!pop.contains(e.target)) select(null); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') select(null); });
  window.addEventListener('resize', placePop);

  all.forEach((n) => { n.hidden = !shown(n); });
  draw(false);

  // Phone list from the same data.
  const li = (n) => {
    const uses = usesOf(n).map((u) => `<a href="${PROJ[u].href}">${PROJ[u].title}</a>`).join('');
    if (n.kids.length) {
      return `<details class="b-${n.b}${n.depth === 1 ? ' glass' : ''}"><summary>${n.d.n}</summary>${uses && n.depth > 1 ? `<div class="uses">${uses}</div>` : ''}${n.kids.map(li).join('')}</details>`;
    }
    return `<div class="leaf">${n.d.n}</div>${uses ? `<div class="uses">${uses}</div>` : ''}`;
  };
  list.innerHTML = root.kids.map(li).join('');
})();
