// Work page: one 3D stage, like the home page.
// - A grid floor with a model of each project. One stands on a slowly turning pedestal.
// - Hover a model for a short description. Click it and it takes the pedestal, and that
//   project's page slides in beside the stage. The other models stay clickable.
// The project text is loaded from the ordinary project pages (work/*.html), so those pages
// stay the single source, and remain what phones and browsers without WebGL get.
import {
  WebGLRenderer, Scene, PerspectiveCamera, Mesh, BoxGeometry, MeshBasicMaterial, HemisphereLight, DirectionalLight,
  Vector3, Vector2, Raycaster, PMREMGenerator, ACESFilmicToneMapping, RoomEnvironment,
} from './vendor/three-gltf.min.js';
import { makeWorld, viewFor, FOV } from './stage-world.js?v=2';

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const items = [...document.querySelectorAll('.wk-grid .wk')].map((a) => ({
  a,
  href: a.getAttribute('href'),
  slug: a.getAttribute('href').replace(/^work\/|\.html$/g, ''),
  model: a.querySelector('.wk-pic').dataset.model,
  name: a.querySelector('.wk-name').textContent,
  role: a.querySelector('.wk-role').textContent,
  line: a.querySelector('.wk-line').textContent,
}));
const wide = () => window.innerWidth > 980;
const arrive = document.documentElement.classList.contains('from-home');
// Stepping through the home page's Projects screen hands over the world's clock and the
// arm's angle, so the first frame here is the last frame there.
let carried = null;
try { carried = JSON.parse(sessionStorage.getItem('portal') || 'null'); sessionStorage.removeItem('portal'); } catch (err) { /* private mode */ }
const still = document.querySelector('.wk-arrive');
// The list waits out of sight while the stage loads (wide windows only), so it never
// flashes up first. If the stage cannot start, the list simply shows.
const unveil = () => {
  document.documentElement.classList.remove('from-home-hold', 'stage-wait');
  if (still) { still.classList.add('gone'); setTimeout(() => still.remove(), 700); }
};

async function start() {
  if (!items.length || !wide()) { unveil(); return; }
  const canvas = document.createElement('canvas');
  canvas.className = 'wk-stage';
  let renderer;
  try { renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true }); } catch (err) { unveil(); return; }
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;
  const scene = new Scene();
  scene.environment = new PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  scene.add(new HemisphereLight(0xffffff, 0xc9d6f2, 1.0));
  const sun = new DirectionalLight(0xffffff, 2.2);
  sun.position.set(2, 5, 4);
  scene.add(sun);
  const camera = new PerspectiveCamera(FOV, 1, 0.1, 80);

  // Boxes are [width, height, depth, x, y from the floor]. The arm gets three (column, upper
  // arm, gripper) so the empty space under its reach does not block what stands behind it.
  const HIT = {
    arm: [[0.6, 1.0, 0.6, -0.3, 0], [1.1, 0.5, 0.5, 0.1, 0.85], [0.55, 0.6, 0.45, 0.65, 0.35]],
    drone: [[1.75, 0.66, 1.75]], printer: [[1.3, 1.36, 1.1]], shutter: [[1.2, 1.5, 0.16]], phone: [[0.66, 1.32, 0.1]], laptop: [[1.5, 1.0, 1.05]],
  };
  let world;
  try {
    world = await makeWorld({
      // The click area is one or more boxes shaped like the model, and they turn with it.
      extra: (w) => {
        w.hits = HIT[w.model].map(([bw, bh, bd, bx = 0, by = 0]) => {
          const hit = new Mesh(new BoxGeometry(bw, bh, bd), new MeshBasicMaterial({ visible: false }));
          hit.position.set(bx, by + bh / 2, 0);
          w.spin.add(hit);
          return hit;
        });
      },
    });
  } catch (err) { unveil(); return; }
  scene.add(world.root);
  const { ped } = world;
  // Join each project in the list to its model.
  items.splice(0, items.length, ...items.map((d) => Object.assign(world.items.find((w) => w.model === d.model), d)));
  items.forEach((it) => {
    it.hits.forEach((h) => { h.userData.it = it; });
    it.tag = document.createElement('button');
    it.tag.type = 'button';
    it.tag.className = 'wk-tag';
    it.tag.textContent = it.name;
    it.tag.addEventListener('click', () => choose(it, true));
  });

  const stage = document.createElement('div');
  stage.className = 'wk-stage-wrap';
  const tip = document.createElement('div');
  tip.className = 'wk-tip';
  const panel = document.createElement('aside');
  panel.className = 'wk-panel';
  panel.setAttribute('aria-label', 'Project');
  panel.innerHTML = '<button type="button" class="wk-close" aria-label="Close project">Close ×</button><div class="wk-panel-body"></div>';
  const body = panel.querySelector('.wk-panel-body');
  stage.append(canvas, ...items.map((it) => it.tag), tip);
  document.body.append(stage, panel);
  document.body.classList.add('stage-on');

  let featured = items[0];
  let open = false;
  let hot = null;
  const cache = new Map();
  const load = (it) => {
    if (!cache.has(it.slug)) {
      cache.set(it.slug, fetch(it.href).then((r) => r.text()).then((html) => {
        const main = new DOMParser().parseFromString(html, 'text/html').querySelector('main');
        main.querySelectorAll('.crumb, .pager').forEach((el) => el.remove());
        main.querySelectorAll('.reveal').forEach((el) => el.classList.remove('reveal'));
        // The project pages live one folder down, so their links are rewritten for this page.
        ['src', 'href', 'poster'].forEach((attr) => main.querySelectorAll(`[${attr}]`).forEach((el) => {
          const v = el.getAttribute(attr);
          if (v.startsWith('../')) el.setAttribute(attr, v.slice(3));
          else if (!/^([a-z]+:|#|\/)/i.test(v)) el.setAttribute(attr, `work/${v}`);
        }));
        return main.innerHTML;
      }).catch(() => `<p>This project could not be loaded here. <a href="${it.href}">Open its page</a>.</p>`));
    }
    return cache.get(it.slug);
  };
  function choose(it, show) {
    featured = it;
    if (show) {
      open = true;
      document.body.classList.add('panel-open');
      panel.dataset.slug = it.slug;
      body.classList.add('swap');
      load(it).then((html) => {
        if (panel.dataset.slug !== it.slug) return;
        body.innerHTML = html;
        panel.scrollTop = 0;
        body.classList.remove('swap');
      });
      if (location.hash !== `#${it.slug}`) history.replaceState(null, '', `#${it.slug}`);
    }
  }
  const close = () => {
    open = false;
    document.body.classList.remove('panel-open');
    history.replaceState(null, '', location.pathname);
  };
  panel.querySelector('.wk-close').addEventListener('click', close);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && open) close(); });

  const ray = new Raycaster();
  const mouse = new Vector2(9, 9);
  const pick = (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(mouse, camera);
    const hit = ray.intersectObjects(items.flatMap((it) => it.hits))[0];
    return hit ? hit.object.userData.it : null;
  };
  canvas.addEventListener('pointermove', (e) => { hot = pick(e); canvas.style.cursor = hot ? 'pointer' : ''; });
  canvas.addEventListener('pointerleave', () => { hot = null; });
  canvas.addEventListener('click', (e) => { const it = pick(e); if (it) choose(it, true); });
  items.forEach((it) => {
    it.tag.addEventListener('pointerenter', () => { hot = it; });
    it.tag.addEventListener('pointerleave', () => { if (hot === it) hot = null; });
  });

  // Every model starts in its place at full size; the stage fades in as a whole.
  const want = items.find((it) => `#${it.slug}` === location.hash);
  if (want) featured = want;
  if (arrive && carried) featured.turn = carried.turn;
  world.settle(featured, Boolean(want));

  let share = want ? 0.36 : 1;   // how much of the window the stage takes: 1, or about a third with the panel open
  let need = want ? 2.5 : 5.2;   // half-width of floor the camera must show
  const eyeAt = new Vector3();
  const v = new Vector3();
  let prev = performance.now();
  let t = arrive && carried ? carried.t : 0;
  let shown = false;
  const frame = (now) => {
    const dt = Math.min(0.05, (now - prev) / 1000);
    prev = now;
    if (!document.hidden && document.body.classList.contains('stage-on')) {
      t += dt;
      const ease = 1 - Math.exp(-dt * 5);
      share += ((open ? 0.36 : 1) - share) * ease;
      need += ((open ? 2.5 : 5.2) - need) * ease;
      // The canvas always fills the window, so the grid runs on under the project. With a
      // project open the view is shifted so the scene sits in the left part.
      const W = window.innerWidth;
      const H = window.innerHeight;
      if (canvas.width !== Math.round(W * renderer.getPixelRatio()) || canvas.height !== Math.round(H * renderer.getPixelRatio())) renderer.setSize(W, H, false);
      canvas.style.width = `${W}px`;
      canvas.style.height = `${H}px`;
      camera.aspect = W / H;
      camera.setViewOffset(W, H, (W * (1 - share)) / 2, 0, W, H);
      const view = viewFor(camera.aspect, share, need);
      eyeAt.copy(view.eye);
      if (!camera.position.lengthSq()) camera.position.copy(eyeAt);
      camera.position.lerp(eyeAt, ease);
      camera.lookAt(0, 0.75, -0.6);
      world.time.value = reduced ? 0 : t;

      items.forEach((it) => {
        const on = it === featured;
        const want = world.target(it, featured, open, v) * (it === hot && !on ? 1.08 : 1);
        if (!it.placed) { it.pos.copy(v); it.placed = true; }
        it.pos.lerp(v, ease);
        // A model on its way to or from the pedestal lifts over the others.
        const far = it.pos.distanceTo(v);
        it.holder.position.set(it.pos.x, it.pos.y + Math.min(0.5, far * 0.35), it.pos.z);
        it.size += (want - it.size) * ease;
        if (!reduced && (on || it === hot)) it.turn += dt * (on ? 0.35 : 0.9);
        world.pose(it);
        // Name tag under each model.
        v.set(it.pos.x, it.pos.y - 0.02, it.pos.z + (on ? 1.5 : 0.75)).project(camera);
        it.tag.style.transform = `translate(${((v.x + 1) / 2) * W}px, ${((1 - v.y) / 2) * H}px) translate(-50%, 0)`;
        it.tag.classList.toggle('on', on);
        it.tag.classList.toggle('hot', it === hot);
        it.tag.classList.toggle('quiet', open && !on && it !== hot);
      });
      if (!reduced) ped.rotation.z = featured.turn;

      if (hot) {
        v.set(hot.pos.x, hot.pos.y + 1.9 * hot.size, hot.pos.z).project(camera);
        tip.innerHTML = `<b>${hot.name}</b><span>${hot.role}</span><p>${hot.line}</p><i>${hot === featured && open ? 'Open beside the stage' : 'Click to open'}</i>`;
        tip.style.transform = `translate(${Math.min(Math.max(((v.x + 1) / 2) * W, 170), W * share - 170)}px, ${Math.max(((1 - v.y) / 2) * H, 150)}px) translate(-50%, -100%)`;
      }
      tip.classList.toggle('on', Boolean(hot));
      renderer.render(scene, camera);
      if (!shown) { shown = true; requestAnimationFrame(unveil); }
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  if (want) choose(want, true);

  // A plain list is one click away, and narrow windows fall back to it.
  const toggle = document.querySelector('.wk-view');
  const setList = (list) => {
    document.body.classList.toggle('stage-on', !list);
    if (list) close();
    if (toggle) toggle.textContent = list ? '3D view' : 'List view';
  };
  if (toggle) { toggle.hidden = false; toggle.addEventListener('click', () => setList(document.body.classList.contains('stage-on'))); }
  window.addEventListener('resize', () => { if (!wide()) setList(true); });

}
start();
