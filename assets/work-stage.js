// Work page: one 3D stage, like the home page.
// - A grid floor with a model of each project. One stands on a slowly turning pedestal.
// - Hover a model for a short description. Click it and it takes the pedestal, and that
//   project's page slides in beside the stage. The other models stay clickable.
// The project text is loaded from the ordinary project pages (work/*.html), so those pages
// stay the single source, and remain what phones and browsers without WebGL get.
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, PlaneGeometry, BoxGeometry, CylinderGeometry,
  MeshStandardMaterial, MeshBasicMaterial, ShaderMaterial, HemisphereLight, DirectionalLight,
  Vector3, Vector2, Raycaster, CanvasTexture, PMREMGenerator, ACESFilmicToneMapping, RoomEnvironment,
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
const arrive = document.documentElement.classList.contains('from-home');

// The same floor as the home page (fine and bold lines, a dot at each crossing with a slow
// wave of brightness, drifting toward the viewer), four times larger to suit this scene.
const gridVert = `
  varying vec3 vP;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vP = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }`;
const gridFrag = `
  varying vec3 vP;
  uniform float time;
  float lines(vec2 p, float cell) {
    vec2 q = p / cell;
    vec2 g = abs(fract(q - 0.5) - 0.5) / fwidth(q);
    return 1.0 - min(min(g.x, g.y), 1.0);
  }
  void main() {
    vec2 p = vP.xz / 4.0;
    float d = length(p - vec2(0.0, 0.0));
    float fade = exp(-d * 1.15);
    vec2 q = p - time * vec2(0.004, 0.011);
    float minor = lines(q, 0.05);
    float major = lines(q, 0.25);
    vec2 c = (fract(q / 0.05 - 0.5) - 0.5) * 0.05;
    float wave = 0.5 + 0.5 * sin(q.x * 7.0 + q.y * 4.0 + time * 0.9);
    float dotv = smoothstep(0.0045, 0.002, length(c)) * (0.35 + 1.1 * wave);
    float ink = (minor * 0.2 + major * 0.38 + dotv * 0.5) * fade;
    gl_FragColor = vec4(vec3(0.03, 0.14, 0.82), min(ink, 1.0));
    #include <colorspace_fragment>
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
  const floor = new Mesh(new PlaneGeometry(56, 56), new ShaderMaterial({ vertexShader: gridVert, fragmentShader: gridFrag, uniforms: floorU, transparent: true, depthWrite: false }));
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);

  // The chosen project's spot: a turntable drawn on the floor in the same blue line as the
  // grid (a ring, a fainter inner ring and tick marks that turn with the model).
  const PED = new Vector3(0, 0, 0.7);
  const PED_H = 0;
  const ped = new Mesh(new PlaneGeometry(3.6, 3.6), new ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      varying vec2 vUv;
      float ring(float r, float at, float w) { float f = abs(r - at) / fwidth(r); return 1.0 - min(f / w, 1.0); }
      void main() {
        vec2 p = (vUv - 0.5) * 3.6;
        float r = length(p);
        float ang = atan(p.y, p.x);
        float a = ring(r, 1.3, 1.6) * 0.75 + ring(r, 1.12, 1.0) * 0.28;
        float tick = 1.0 - min(abs(fract(ang / 6.2831853 * 48.0 + 0.5) - 0.5) * 48.0 / 6.2831853 * r / fwidth(r) / 1.2, 1.0);
        a += tick * step(1.3, r) * step(r, 1.4) * 0.5;
        a += smoothstep(1.3, 0.0, r) * 0.07 * step(r, 1.3);
        gl_FragColor = vec4(vec3(0.03, 0.14, 0.82), a);
        #include <colorspace_fragment>
      }`,
  }));
  ped.rotation.x = -Math.PI / 2;
  ped.position.set(PED.x, 0.006, PED.z);
  scene.add(ped);

  // Each project: a holder that moves between its place on the floor and the pedestal.
  // Boxes are [width, height, depth, x, y from the floor]. The arm gets three (column, upper
  // arm, gripper) so the empty space under its reach does not block what stands behind it.
  const HIT = {
    arm: [[0.6, 1.0, 0.6, -0.3, 0], [1.1, 0.5, 0.5, 0.1, 0.85], [0.55, 0.6, 0.45, 0.65, 0.35]],
    drone: [[1.75, 0.66, 1.75]], printer: [[1.3, 1.36, 1.1]], shutter: [[1.2, 1.5, 0.16]], phone: [[0.66, 1.32, 0.1]], laptop: [[1.5, 1.0, 1.05]],
  };
  // Reflection materials: the same look, see-through, and fading the further below the floor.
  const ghosts = new Map();
  const ghost = (m) => {
    if (!ghosts.has(m)) {
      const g = m.clone();
      g.transparent = true;
      g.depthWrite = false;
      g.onBeforeCompile = (sh) => {
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vDeep;').replace('#include <project_vertex>', '#include <project_vertex>\nvDeep = -(modelMatrix * vec4(transformed, 1.0)).y;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vDeep;').replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a *= 0.3 * pow(clamp(1.0 - vDeep / 0.9, 0.0, 1.0), 2.0);');
      };
      ghosts.set(m, g);
    }
    return ghosts.get(m);
  };
  const SIZE = { arm: 1.0, drone: 1.0, printer: 0.82, shutter: 0.8, phone: 0.9, laptop: 0.85 };
  await Promise.all(items.map(async (it) => {
    it.holder = new Group();
    it.spin = new Group();
    it.shade = new Group();
    await build[it.model](it.spin, it.shade);
    it.holder.add(it.spin, it.shade);
    // A faint copy under the floor, fading with depth, as on the home page.
    it.mirrorSpin = it.spin.clone(true);
    it.mirrorSpin.traverse((o) => {
      if (!o.isMesh) return;
      o.material = ghost(o.material);
      o.renderOrder = -1;
    });
    // The click area is one or more boxes shaped like the model, and they turn with it.
    it.hits = HIT[it.model].map(([bw, bh, bd, bx = 0, by = 0]) => {
      const hit = new Mesh(new BoxGeometry(bw, bh, bd), new MeshBasicMaterial({ visible: false }));
      hit.position.set(bx, by + bh / 2, 0);
      hit.userData.it = it;
      it.spin.add(hit);
      return hit;
    });
    it.mirror = new Group();
    it.mirror.scale.y = -1;
    it.mirror.add(it.mirrorSpin);
    it.holder.add(it.mirror);
    it.shade.visible = false;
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
    wide: [[-4.3, 0.7], [-3.0, -2.2], [-1.7, -4.3], [1.7, -4.3], [3.0, -2.2], [4.3, 0.7]],
    tight: [[-1.9, -1.9], [-1.75, -4.3], [-0.65, -6.4], [0.65, -6.4], [1.75, -4.3], [1.9, -1.9]],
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
      const dist = need / (Math.tan((camera.fov * Math.PI) / 360) * camera.aspect * share);
      eyeAt.set(0, 1.2 + dist * 0.3, PED.z + dist * 0.95);
      if (!camera.position.lengthSq()) {
        // Coming from the home page, the view starts close and low, as if it had just stepped
        // through the Projects screen, then pulls back to show the whole floor.
        camera.position.copy(eyeAt);
        if (arrive && !reduced) camera.position.set(0, 0.95, PED.z + dist * 0.3);
      }
      camera.position.lerp(eyeAt, arrive && t < 3 ? 1 - Math.exp(-dt * 1.8) : ease);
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
        const want = SIZE[it.model] * (on ? 1.3 : 0.8) * (it === hot && !on ? 1.08 : 1);
        it.size += (want - it.size) * ease;
        it.holder.scale.setScalar(it.size);
        if (!reduced && (on || it === hot)) it.turn += dt * (on ? 0.35 : 0.9);
        const sway = it.model === 'phone' || it.model === 'laptop';
        it.spin.rotation.y = sway ? Math.sin(it.turn * 1.3) * 0.5 : it.turn;
        it.mirrorSpin.rotation.y = it.spin.rotation.y;
        it.mirror.position.y = (-2 * it.holder.position.y) / Math.max(it.size, 0.01);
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
