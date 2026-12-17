// Life page: one long wall of glass screens on the grid floor, in the home page's style.
// - Sport, Creative and Cooking stand side by side along a gentle curve. Each screen takes
//   its own clip's shape, all on one floor line; a feature screen is taller.
// - Glide along the wall with a scroll (two fingers or the wheel), by moving the pointer to
//   an edge, with the arrow keys, or with the section menu.
// - Hovering a screen brings it forward. Clicking steps up to it and plays it.
// The screens come from the list in life.html, which stays what phones and browsers
// without WebGL get.
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, PlaneGeometry, ShaderMaterial,
  CanvasTexture, VideoTexture, SRGBColorSpace, Vector3, Vector2, Raycaster,
} from './vendor/three-gltf.min.js';

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const wide = () => window.innerWidth > 980;
const unveil = () => document.documentElement.classList.remove('stage-wait');

// Sizes, in metres of this world.
const H = 1;            // height of an ordinary screen
const H_FEATURE = 1.42; // height of a group's feature screen
const LIFT = 0.07;      // every screen floats this far above the floor
const GAP = 0.16;       // between screens
const GROUP_GAP = 1.0;  // between groups
const R = 16;           // radius of the wall's curve (the viewer stands on the inside)
const FOV = 34;
const SEE = 2.5;        // half the width of wall the view takes in
const EYE_Y = 1.12;
const LOOK_Y = 0.66;
const PAPER = '#F7F9FD';
const INK = '#14171C';

// The floor: the same grid as the home and Projects floors (fine and bold lines, dots at the
// crossings with a slow wave of brightness, drifting toward the viewer), fading out around
// the part of the wall in view.
const floorVert = `
  varying vec2 vP;
  void main() {
    vP = vec2(position.x, -position.y);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;
const floorFrag = `
  varying vec2 vP;
  uniform float time;
  uniform vec2 centre;
  float lines(vec2 p, float cell) {
    vec2 q = p / cell;
    vec2 g = abs(fract(q - 0.5) - 0.5) / fwidth(q);
    return 1.0 - min(min(g.x, g.y), 1.0);
  }
  void main() {
    vec2 p = vP / 4.0;
    float d = length((vP - centre) / 4.0);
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

// A screen: its picture with rounded corners. The copy under the floor is a faint
// reflection that fades with depth, as on the home page.
const screenVert = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;
const screenFrag = `
  uniform sampler2D map;
  uniform float film;
  uniform float hover;
  uniform float mirror;
  uniform float on;
  uniform vec2 size;
  varying vec2 vUv;
  float box(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
  void main() {
    vec3 col = texture2D(map, vUv).rgb;
    // Video frames arrive sRGB-encoded; decode them here so they are not brightened twice.
    col = mix(col, pow(col, vec3(2.2)), film) * (1.0 + 0.08 * hover);
    vec2 p = (vUv - 0.5) * size;
    float a = smoothstep(0.0, -0.004, box(p, size * 0.5, 0.028)) * on;
    if (a < 0.01) discard;
    a *= mix(1.0, 0.22 * pow(1.0 - vUv.y, 2.5), mirror);
    gl_FragColor = vec4(col, a);
    #include <colorspace_fragment>
  }`;

const shapeOf = (s) => { const [w, h] = (s || '9:16').split(':').map(Number); return w / h; };

// A stand-in picture for a clip that is not in yet: what goes there and its shape.
function blankArt(item, w, h) {
  const c = document.createElement('canvas');
  c.height = 640;
  c.width = Math.round((640 * w) / h);
  const g = c.getContext('2d');
  const base = g.createLinearGradient(0, 0, 0, c.height);
  base.addColorStop(0, '#E6EDFC');
  base.addColorStop(1, PAPER);
  g.fillStyle = base;
  g.fillRect(0, 0, c.width, c.height);
  const glow = g.createRadialGradient(c.width / 2, c.height * 0.42, 0, c.width / 2, c.height * 0.42, Math.max(c.width, c.height) * 0.6);
  glow.addColorStop(0, 'rgba(255,255,255,0.75)');
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = glow;
  g.fillRect(0, 0, c.width, c.height);
  // A quiet play mark where the clip will be.
  const cx = c.width / 2;
  const cy = c.height * 0.42;
  g.strokeStyle = 'rgba(47,107,234,0.45)';
  g.lineWidth = 3;
  g.beginPath();
  g.arc(cx, cy, 38, 0, Math.PI * 2);
  g.stroke();
  g.fillStyle = 'rgba(47,107,234,0.55)';
  g.beginPath();
  g.moveTo(cx - 10, cy - 15);
  g.lineTo(cx + 16, cy);
  g.lineTo(cx - 10, cy + 15);
  g.closePath();
  g.fill();
  g.fillStyle = '#6B7383';
  g.font = '400 19px "JetBrains Mono", ui-monospace, Menlo, monospace';
  g.fillText(`${item.shape.replace(':', ' : ')}  ·  ${(item.kind || 'Clip').toUpperCase()}`, 30, 46);
  g.fillStyle = INK;
  g.font = `400 ${item.feature ? 64 : 56}px "Instrument Serif", Georgia, serif`;
  const words = item.cap.split(' ');
  // Wrap the caption to the screen's width, bottom left like the home screens' titles.
  const lines = [];
  let line = '';
  words.forEach((wd) => {
    const next = line ? `${line} ${wd}` : wd;
    if (g.measureText(next).width > c.width - 60 && line) { lines.push(line); line = wd; } else line = next;
  });
  lines.push(line);
  const lh = item.feature ? 64 : 58;
  lines.forEach((l, i) => g.fillText(l, 30, c.height - 34 - (lines.length - 1 - i) * lh));
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// Group names lie on the floor in front of each group.
function floorLabel(text) {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 160;
  const g = c.getContext('2d');
  g.fillStyle = '#1F56D0';
  g.font = '400 120px "Instrument Serif", Georgia, serif';
  g.fillText(text, 8, 118);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  const m = new Mesh(new PlaneGeometry(1.6, 0.25).translate(0.8, 0, 0), new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { map: { value: t } },
    vertexShader: screenVert,
    fragmentShader: 'uniform sampler2D map; varying vec2 vUv; void main() { vec4 c = texture2D(map, vUv); gl_FragColor = vec4(c.rgb, c.a * 0.9); }',
  }));
  m.rotation.x = -Math.PI / 2;
  return m;
}

async function start() {
  const groups = [...document.querySelectorAll('.lf-group')].map((sec) => ({
    id: sec.id,
    name: sec.querySelector('.lf-name').textContent,
    items: [...sec.querySelectorAll('.lf-item')].map((li) => ({
      shape: li.dataset.shape || '9:16',
      feature: li.classList.contains('lf-feature'),
      video: li.dataset.video || null,
      kind: li.dataset.kind || null,
      cap: li.querySelector('.lf-cap').textContent.trim(),
    })),
  }));
  if (!groups.length || !wide()) { unveil(); return; }
  const canvas = document.createElement('canvas');
  canvas.className = 'wk-stage';
  let renderer;
  try { renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true }); } catch (err) { unveil(); return; }
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  const scene = new Scene();
  const camera = new PerspectiveCamera(FOV, 1, 0.05, 80);
  if (document.fonts) await document.fonts.ready;

  // Lay the wall out by distance along it, then bend it round the curve.
  let s = 0;
  const screens = [];
  groups.forEach((gp, gi) => {
    if (gi) s += GROUP_GAP - GAP;
    gp.from = s;
    gp.items.forEach((it) => {
      it.h = it.feature ? H_FEATURE : H;
      it.w = it.h * shapeOf(it.shape);
      it.s = s + it.w / 2;
      it.group = gp;
      s += it.w + GAP;
      screens.push(it);
    });
    gp.to = s - GAP;
  });
  const length = s - GAP;
  const angleAt = (d) => (d - length / 2) / R;
  // A point on the circle of radius r at distance d along the wall, and the way it faces.
  const onArc = (d, r, y, v) => { const a = angleAt(d); return v.set(Math.sin(a) * r, y, -Math.cos(a) * r); };

  const floor = new Mesh(new PlaneGeometry(80, 80), new ShaderMaterial({
    vertexShader: floorVert,
    fragmentShader: floorFrag,
    transparent: true,
    depthWrite: false,
    uniforms: { time: { value: 0 }, centre: { value: new Vector2() } },
  }));
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);
  const fU = floor.material.uniforms;

  const meshes = [];
  screens.forEach((it, i) => {
    let map;
    if (it.video) {
      const v = document.createElement('video');
      v.src = it.video;
      v.muted = true;
      v.loop = true;
      v.playsInline = true;
      v.crossOrigin = 'anonymous';
      if (!reduced) v.play().catch(() => {});
      it.el = v;
      map = new VideoTexture(v);
    } else {
      map = blankArt(it, it.w, it.h);
    }
    const U = { map: { value: map }, film: { value: it.video ? 1 : 0 }, hover: { value: 0 }, mirror: { value: 0 }, on: { value: reduced ? 1 : 0 }, size: { value: new Vector2(it.w, it.h) } };
    const geo = new PlaneGeometry(it.w, it.h);
    const m = new Mesh(geo, new ShaderMaterial({ vertexShader: screenVert, fragmentShader: screenFrag, transparent: true, uniforms: U }));
    const refl = new Mesh(geo, new ShaderMaterial({ vertexShader: screenVert, fragmentShader: screenFrag, transparent: true, depthWrite: false, uniforms: { ...U, mirror: { value: 1 } } }));
    refl.scale.y = -1;
    m.position.y = LIFT + it.h / 2;
    refl.position.y = -m.position.y;
    it.holder = new Group();
    it.holder.add(m, refl);
    it.holder.rotation.y = -angleAt(it.s);
    onArc(it.s, R, 0, it.holder.position);
    m.userData.it = it;
    it.mesh = m;
    it.refl = refl;
    it.U = U;
    it.i = i;
    it.hover = 0;
    scene.add(it.holder);
    meshes.push(m);
  });
  groups.forEach((gp) => {
    const label = floorLabel(gp.name);
    const holder = new Group();
    holder.rotation.y = -angleAt(gp.from);
    onArc(gp.from, R - 0.55, 0.002, holder.position);
    holder.add(label);
    scene.add(holder);
  });

  const stage = document.createElement('div');
  stage.className = 'wk-stage-wrap';
  const hint = document.createElement('div');
  hint.className = 's-hint';
  const back = document.createElement('button');
  back.type = 'button';
  back.className = 'lf-back';
  back.textContent = 'Step back';
  stage.append(canvas, hint);
  document.body.append(stage, back);
  document.body.classList.add('stage-on');

  // The section menu.
  const jump = document.querySelector('.lf-jump');
  groups.forEach((gp) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = gp.name;
    b.addEventListener('click', () => { focus = null; goal = clampS(gp.from + see() * 0.92); });
    jump.append(b);
    gp.button = b;
  });
  jump.hidden = false;

  // Where along the wall the view is (`at`), and where it is heading (`goal`).
  const see = () => SEE;
  const clampS = (d) => {
    const lo = Math.min(length / 2, see() * 0.92);
    const hi = Math.max(length / 2, length - see() * 0.92);
    return Math.min(hi, Math.max(lo, d));
  };
  let goal = clampS(0);
  let at = goal;
  let focus = null;   // the screen stepped up to, if any
  let zoom = 0;       // 0 on the wall view, 1 stepped up to `focus`
  let hot = null;
  const mouse = new Vector2(9, 9);
  const lean = new Vector2();
  let edge = 0;

  const ray = new Raycaster();
  const pick = (e) => {
    mouse.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
    ray.setFromCamera(mouse, camera);
    const hit = ray.intersectObjects(meshes, false)[0];
    return hit ? hit.object.userData.it : null;
  };
  canvas.addEventListener('pointermove', (e) => {
    hot = pick(e);
    canvas.style.cursor = hot ? 'pointer' : '';
    // Near the left or right edge, the view glides that way.
    const x = e.clientX / window.innerWidth;
    edge = x < 0.07 ? -(0.07 - x) / 0.07 : x > 0.93 ? (x - 0.93) / 0.07 : 0;
  });
  canvas.addEventListener('pointerleave', () => { hot = null; edge = 0; mouse.set(9, 9); });
  const stepBack = () => {
    if (!focus) return;
    if (focus.el) focus.el.muted = true;
    focus = null;
  };
  canvas.addEventListener('click', (e) => {
    const it = pick(e);
    if (!it || it === focus) { stepBack(); return; }
    focus = it;
    goal = clampS(it.s);
    if (it.el) { it.el.muted = false; it.el.play().catch(() => {}); }
  });
  back.addEventListener('click', stepBack);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') stepBack();
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { stepBack(); goal = clampS(goal + (e.key === 'ArrowRight' ? 1.2 : -1.2)); }
  });
  // Two-finger scrolls and the wheel both move along the wall.
  window.addEventListener('wheel', (e) => {
    if (e.ctrlKey || !document.body.classList.contains('stage-on')) return;
    e.preventDefault();
    stepBack();
    const px = e.deltaMode === 1 ? 32 : 1;
    goal = clampS(goal + (e.deltaX + e.deltaY) * px * 0.0032);
  }, { passive: false });

  const eye = new Vector3();
  const look = new Vector3();
  const eyeWall = new Vector3();
  const lookWall = new Vector3();
  const eyeNear = new Vector3();
  const lookNear = new Vector3();
  const corner = new Vector3();
  const side = new Vector3();
  let prev = performance.now();
  let t = 0;
  let shown = false;
  const frame = (now) => {
    const dt = Math.min(0.05, (now - prev) / 1000);
    prev = now;
    if (!document.hidden && document.body.classList.contains('stage-on')) {
      t += dt;
      const W = window.innerWidth;
      const Hh = window.innerHeight;
      if (canvas.width !== Math.round(W * renderer.getPixelRatio()) || canvas.height !== Math.round(Hh * renderer.getPixelRatio())) renderer.setSize(W, Hh, false);
      canvas.style.width = `${W}px`;
      canvas.style.height = `${Hh}px`;
      camera.aspect = W / Hh;
      const tanH = Math.tan((FOV * Math.PI) / 360);

      if (edge && !focus) goal = clampS(goal + edge * dt * 2.4);
      // Weighted glide: the view eases toward its goal, never jumps.
      at += (goal - at) * (1 - Math.exp(-dt * (reduced ? 30 : 4.2)));
      zoom += ((focus ? 1 : 0) - zoom) * (1 - Math.exp(-dt * (reduced ? 30 : 3.6)));
      if (mouse.x < 5) lean.lerp(mouse, 1 - Math.exp(-dt * 2.5));

      // The view along the wall: back from it far enough to take in SEE either side.
      const dist = SEE / (tanH * camera.aspect) + 0.6;
      onArc(at, R - dist, EYE_Y, eyeWall);
      onArc(at, R, LOOK_Y, lookWall);
      side.set(Math.cos(angleAt(at)), 0, Math.sin(angleAt(at)));
      eyeWall.addScaledVector(side, lean.x * 0.22);
      eyeWall.y += lean.y * 0.08;
      // Stepped up to one screen: square-on, the screen filling most of the window.
      if (focus) {
        // (A little lower than the middle, clear of the heading.)
        const fit = Math.max((focus.h / 2) / tanH, (focus.w / 2) / (tanH * camera.aspect)) / 0.76;
        onArc(focus.s, R - fit, LIFT + focus.h * 0.56, eyeNear);
        onArc(focus.s, R, LIFT + focus.h * 0.56, lookNear);
      }
      const k = zoom * zoom * (3 - 2 * zoom);
      eye.lerpVectors(eyeWall, eyeNear, k);
      look.lerpVectors(lookWall, lookNear, k);
      camera.position.copy(eye);
      camera.lookAt(look);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      fU.time.value = reduced ? 0 : t;
      // The floor is clearest between the view and the wall.
      onArc(at, R - dist * 0.45, 0, corner);
      fU.centre.value.set(corner.x, corner.z);

      screens.forEach((it) => {
        it.hover += ((it === hot && it !== focus ? 1 : 0) - it.hover) * (1 - Math.exp(-dt * 9));
        it.U.hover.value = it.hover;
        // Screens switch on one after another when the page opens.
        it.U.on.value = reduced ? 1 : Math.min(1, Math.max(0, (t - 0.15 - it.i * 0.05) / 0.5));
        const bob = reduced ? 0 : Math.sin(t * 0.9 + it.i * 2.1) * 0.008;
        onArc(it.s, R - it.hover * 0.14, 0, it.holder.position);
        it.mesh.position.y = LIFT + it.h / 2 + bob + it.hover * 0.02;
        it.refl.position.y = -it.mesh.position.y;
        // Clips play only while near the view.
        if (it.el && !reduced) {
          const near = Math.abs(it.s - at) < SEE * 1.6;
          if (near && it.el.paused) it.el.play().catch(() => {});
          else if (!near && !it.el.paused) it.el.pause();
        }
      });
      // The section in view is marked in the menu.
      groups.forEach((gp) => gp.button.classList.toggle('on', at >= gp.from - GROUP_GAP / 2 && at <= gp.to + GROUP_GAP / 2));
      document.body.classList.toggle('lf-near', Boolean(focus));

      if (hot && hot !== focus) {
        hot.mesh.localToWorld(corner.set(hot.w / 2, hot.h / 2, 0)).project(camera);
        hint.textContent = 'Play';
        hint.style.transform = `translate(${((corner.x + 1) / 2) * W}px, ${((1 - corner.y) / 2) * Hh}px) translate(-100%, 0)`;
      }
      hint.classList.toggle('on', Boolean(hot) && hot !== focus);
      renderer.render(scene, camera);
      if (!shown) { shown = true; requestAnimationFrame(unveil); }
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);

  // Narrow windows fall back to the plain list.
  window.addEventListener('resize', () => {
    const on = wide();
    document.body.classList.toggle('stage-on', on);
    jump.hidden = !on;
  });
}
start();
