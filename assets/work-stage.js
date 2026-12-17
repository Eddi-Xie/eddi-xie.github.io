// Work page: one 3D stage, like the home page.
// - A grid floor with a model of each project. One stands on a slowly turning pedestal.
// - Hover a model for a short description. Click it and it takes the pedestal, and that
//   project's page slides in beside the stage. The other models stay clickable.
// The project text is loaded from the ordinary project pages (work/*.html), so those pages
// stay the single source, and remain what phones and browsers without WebGL get.
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, PlaneGeometry, BoxGeometry, CylinderGeometry,
  MeshStandardMaterial, MeshBasicMaterial, ShaderMaterial, HemisphereLight, DirectionalLight,
  Vector3, Vector2, Raycaster, PMREMGenerator, ACESFilmicToneMapping, RoomEnvironment,
} from './vendor/three-gltf.min.js';
import { build } from './models.js';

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

const gridVert = `
  varying vec3 vPos;
  void main() { vPos = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vPos, 1.0); }`;
const gridFrag = `
  varying vec3 vPos;
  uniform float time;
  float line(float v, float w) { float f = abs(fract(v - 0.5) - 0.5) / fwidth(v); return 1.0 - min(f / w, 1.0); }
  void main() {
    vec2 p = vPos.xz + vec2(time * 0.03, time * 0.02);
    float fine = max(line(p.x * 2.0, 1.0), line(p.y * 2.0, 1.0));
    float bold = max(line(p.x * 0.5, 1.4), line(p.y * 0.5, 1.4));
    float d = length(vPos.xz - vec2(0.0, -1.0));
    float fade = smoothstep(11.0, 2.0, d);
    float a = (fine * 0.16 + bold * 0.3) * fade;
    gl_FragColor = vec4(0.18, 0.42, 0.92, a);
  }`;

async function start() {
  if (!items.length || !wide()) return;
  const canvas = document.createElement('canvas');
  canvas.className = 'wk-stage';
  let renderer;
  try { renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true }); } catch (err) { return; }
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;
  const scene = new Scene();
  scene.environment = new PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  scene.add(new HemisphereLight(0xffffff, 0xc9d6f2, 1.0));
  const sun = new DirectionalLight(0xffffff, 2.2);
  sun.position.set(2, 5, 4);
  scene.add(sun);
  const camera = new PerspectiveCamera(34, 1, 0.1, 80);

  const floorU = { time: { value: 0 } };
  const floor = new Mesh(new PlaneGeometry(40, 40), new ShaderMaterial({ vertexShader: gridVert, fragmentShader: gridFrag, uniforms: floorU, transparent: true, depthWrite: false }));
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);

  // The pedestal: a low black disc with a blue rim.
  const PED = new Vector3(0, 0, 0.7);
  const PED_H = 0.14;
  const ped = new Group();
  ped.position.copy(PED);
  const disc = (r1, r2, h, y, mat) => { const m = new Mesh(new CylinderGeometry(r1, r2, h, 72), mat); m.position.y = y; return m; };
  ped.add(
    disc(1.25, 1.32, PED_H, PED_H / 2, new MeshStandardMaterial({ color: 0x15171c, roughness: 0.4, metalness: 0.3 })),
    disc(1.27, 1.27, 0.018, PED_H + 0.002, new MeshBasicMaterial({ color: 0x2f6bea })),
    disc(1.2, 1.2, 0.02, PED_H + 0.004, new MeshStandardMaterial({ color: 0x1b1e25, roughness: 0.35, metalness: 0.3 })),
  );
  scene.add(ped);

  // Each project: a holder that moves between its place on the floor and the pedestal.
  const SIZE = { arm: 1.0, drone: 1.0, printer: 0.82, shutter: 0.8, phone: 0.9, laptop: 0.85 };
  await Promise.all(items.map(async (it) => {
    it.holder = new Group();
    it.spin = new Group();
    it.shade = new Group();
    await build[it.model](it.spin, it.shade);
    it.holder.add(it.spin, it.shade);
    it.hit = new Mesh(new BoxGeometry(1.7, 1.7, 1.7), new MeshBasicMaterial({ visible: false }));
    it.hit.position.y = 0.85;
    it.hit.userData.it = it;
    it.holder.add(it.hit);
    it.pos = new Vector3();
    it.size = 0.01;
    it.turn = -0.5;
    scene.add(it.holder);
    it.tag = document.createElement('button');
    it.tag.type = 'button';
    it.tag.className = 'wk-tag';
    it.tag.textContent = it.name;
    it.tag.addEventListener('click', () => choose(it, true));
  }));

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
  // Every project has its own place on the floor, three each side, so the space behind the
  // pedestal stays clear. The one on the pedestal leaves its place empty.
  const HOMES = {
    wide: [[-4.1, 0.3], [-3.2, -1.9], [-1.8, -3.9], [1.8, -3.9], [3.2, -1.9], [4.1, 0.3]],
    tight: [[-2.5, -0.3], [-2.1, -2.3], [-1.1, -4.2], [1.1, -4.2], [2.1, -2.3], [2.5, -0.3]],
  };
  const ORDER = [2, 0, 1, 4, 3, 5];
  items.forEach((it, i) => { it.home = ORDER[i % 6]; });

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
        body.innerHTML = `${html}<p class="wk-full"><a href="${it.href}">Open this project as its own page ↗</a></p>`;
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
    const hit = ray.intersectObjects(items.map((it) => it.hit))[0];
    return hit ? hit.object.userData.it : null;
  };
  canvas.addEventListener('pointermove', (e) => { hot = pick(e); canvas.style.cursor = hot ? 'pointer' : ''; });
  canvas.addEventListener('pointerleave', () => { hot = null; });
  canvas.addEventListener('click', (e) => { const it = pick(e); if (it) choose(it, true); });
  items.forEach((it) => {
    it.tag.addEventListener('pointerenter', () => { hot = it; });
    it.tag.addEventListener('pointerleave', () => { if (hot === it) hot = null; });
  });

  let share = 1;            // how much of the window the stage takes: 1, or about half with the panel open
  let need = 5.2;           // half-width of floor the camera must show
  const eyeAt = new Vector3();
  const v = new Vector3();
  let prev = performance.now();
  let t = 0;
  const frame = (now) => {
    const dt = Math.min(0.05, (now - prev) / 1000);
    prev = now;
    if (!document.hidden && document.body.classList.contains('stage-on')) {
      t += dt;
      const ease = 1 - Math.exp(-dt * 5);
      share += ((open ? 0.52 : 1) - share) * ease;
      need += ((open ? 3.3 : 5.2) - need) * ease;
      const W = Math.round(window.innerWidth * share);
      const H = window.innerHeight;
      if (canvas.width !== Math.round(W * renderer.getPixelRatio()) || canvas.height !== Math.round(H * renderer.getPixelRatio())) renderer.setSize(W, H, false);
      canvas.style.width = `${W}px`;
      canvas.style.height = `${H}px`;
      camera.aspect = W / H;
      camera.updateProjectionMatrix();
      const dist = need / (Math.tan((camera.fov * Math.PI) / 360) * camera.aspect);
      eyeAt.set(0, 1.2 + dist * 0.3, PED.z + dist * 0.95);
      camera.position.lerp(eyeAt, camera.position.lengthSq() ? ease : 1);
      camera.lookAt(0, 0.75, -0.6);
      floorU.time.value = reduced ? 0 : t;

      const places = open ? HOMES.tight : HOMES.wide;
      items.forEach((it) => {
        const on = it === featured;
        const [x, z] = on ? [PED.x, PED.z] : places[it.home];
        v.set(x, on ? PED_H + 0.01 : 0, z);
        if (!it.placed) { it.pos.copy(v); it.placed = true; }
        it.pos.lerp(v, ease);
        // A model on its way to or from the pedestal lifts over the others.
        const far = it.pos.distanceTo(v);
        it.holder.position.set(it.pos.x, it.pos.y + Math.min(0.5, far * 0.35), it.pos.z);
        const want = SIZE[it.model] * (on ? 1.25 : 0.8) * (it === hot && !on ? 1.08 : 1);
        it.size += (want - it.size) * ease;
        it.holder.scale.setScalar(it.size);
        it.shade.visible = !on;
        if (!reduced && (on || it === hot)) it.turn += dt * (on ? 0.35 : 0.9);
        const sway = it.model === 'phone' || it.model === 'laptop';
        it.spin.rotation.y = sway ? Math.sin(it.turn * 1.3) * 0.5 : it.turn;
        // Name tag under each model.
        v.set(it.pos.x, it.pos.y - 0.02, it.pos.z + (on ? 1.5 : 0.75)).project(camera);
        it.tag.style.transform = `translate(${((v.x + 1) / 2) * W}px, ${((1 - v.y) / 2) * H}px) translate(-50%, 0)`;
        it.tag.classList.toggle('on', on);
        it.tag.classList.toggle('hot', it === hot);
        it.tag.classList.toggle('quiet', open && !on && it !== hot);
      });
      if (!reduced) ped.rotation.y = featured.turn;

      if (hot) {
        v.set(hot.pos.x, hot.pos.y + 1.9 * hot.size, hot.pos.z).project(camera);
        tip.innerHTML = `<b>${hot.name}</b><span>${hot.role}</span><p>${hot.line}</p><i>${hot === featured && open ? 'Open beside the stage' : 'Click to open'}</i>`;
        tip.style.transform = `translate(${Math.min(Math.max(((v.x + 1) / 2) * W, 170), W - 170)}px, ${Math.max(((1 - v.y) / 2) * H, 150)}px) translate(-50%, -100%)`;
      }
      tip.classList.toggle('on', Boolean(hot));
      renderer.render(scene, camera);
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);

  // A plain list is one click away, and narrow windows fall back to it.
  const toggle = document.querySelector('.wk-view');
  const setList = (list) => {
    document.body.classList.toggle('stage-on', !list);
    if (list) close();
    if (toggle) toggle.textContent = list ? '3D view' : 'List view';
  };
  if (toggle) { toggle.hidden = false; toggle.addEventListener('click', () => setList(document.body.classList.contains('stage-on'))); }
  window.addEventListener('resize', () => { if (!wide()) setList(true); });

  const want = items.find((it) => `#${it.slug}` === location.hash);
  if (want) choose(want, true);
}
start();
