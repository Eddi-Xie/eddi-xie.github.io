// The Projects floor: the grid, the turntable and the six project models, in their places.
// The Projects page (work-stage.js) builds its stage from this, and the home page builds the
// same world behind its Projects screen, so stepping through that screen lands on exactly
// what the Projects page then shows.
// Everything is laid out in the world's own units, inside one group, so the home page can
// shrink it and set it anywhere.
import { Group, Mesh, PlaneGeometry, ShaderMaterial, Vector3 } from './vendor/three-gltf.min.js';
import { build } from './models.js?v=7';

// The models in the order of the Projects page's list.
export const MODELS = ['arm', 'drone', 'printer', 'phone', 'shutter', 'laptop'];
export const PED = new Vector3(0, 0, 0.7);
export const SIZE = { arm: 1.0, drone: 1.0, printer: 0.82, shutter: 0.8, phone: 0.9, laptop: 0.85 };
// Every project has its own place on the floor, three each side, so the space behind the
// pedestal stays clear. The one on the pedestal leaves its place empty.
export const HOMES = {
  wide: [[-4.3, 0.7], [-3.0, -2.2], [-1.7, -4.3], [1.7, -4.3], [3.0, -2.2], [4.3, 0.7]],
  tight: [[-1.9, -1.9], [-1.75, -4.3], [-0.65, -6.4], [0.65, -6.4], [1.75, -4.3], [1.9, -1.9]],
};
export const ORDER = [2, 0, 1, 4, 3, 5];
export const START_TURN = -0.5;

// The view the Projects page opens on, for a window of this shape.
export const FOV = 34;
export function viewFor(aspect, share = 1, need = 5.2) {
  const dist = need / (Math.tan((FOV * Math.PI) / 360) * aspect * share);
  return { eye: new Vector3(0, 1.2 + dist * 0.3, PED.z + dist * 0.95), look: new Vector3(0, 0.75, -0.6) };
}

// The same floor as the home page (fine and bold lines, a dot at each crossing with a slow
// wave of brightness, drifting toward the viewer), four times larger to suit this scene.
// It works in the world's own units, wherever the group is placed.
const gridVert = `
  varying vec3 vP;
  void main() {
    vP = vec3(position.x, 0.0, -position.y);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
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
    float d = length(p);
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

// The chosen project's spot: a turntable drawn on the floor in the same blue line as the
// grid (a ring, a fainter inner ring and tick marks that turn with the model).
const ringFrag = `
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
  }`;

// Builds the world into a new group. `extra` lets a caller add things to each model (the
// Projects page adds click areas). `stencil` (a stencil value) makes every part draw only
// where the home page's Projects screen has marked its window, after the glass.
export async function makeWorld({ extra, stencil } = {}) {
  const root = new Group();
  const time = { value: 0 };
  // Where the floor is, so reflections fade with depth below it in the world's own units.
  const below = { floorY: { value: 0 }, perUnit: { value: 1 } };
  const mats = new Set();
  const clip = (m) => {
    if (!stencil) return m;
    m.stencilWrite = true;
    m.stencilRef = stencil;
    m.stencilFunc = 514;   // EQUAL
    // Drawn with the see-through things, so it comes after the glass that marks the window.
    m.transparent = true;
    mats.add(m);
    return m;
  };

  const floor = new Mesh(new PlaneGeometry(56, 56), clip(new ShaderMaterial({ vertexShader: gridVert, fragmentShader: gridFrag, uniforms: { time }, transparent: true, depthWrite: false })));
  floor.rotation.x = -Math.PI / 2;
  if (stencil) floor.renderOrder = 2;
  root.add(floor);

  const ped = new Mesh(new PlaneGeometry(3.6, 3.6), clip(new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: ringFrag,
  })));
  ped.rotation.x = -Math.PI / 2;
  ped.position.set(PED.x, 0.006, PED.z);
  if (stencil) ped.renderOrder = 2;
  root.add(ped);

  // Reflection materials: the same look, see-through, and fading the further below the floor.
  const ghosts = new Map();
  const ghost = (m) => {
    if (!ghosts.has(m)) {
      const g = clip(m.clone());
      g.transparent = true;
      g.depthWrite = false;
      g.onBeforeCompile = (sh) => {
        sh.uniforms.floorY = below.floorY;
        sh.uniforms.perUnit = below.perUnit;
        sh.vertexShader = sh.vertexShader
          .replace('#include <common>', '#include <common>\nuniform float floorY;\nuniform float perUnit;\nvarying float vDeep;')
          .replace('#include <project_vertex>', '#include <project_vertex>\nvDeep = (floorY - (modelMatrix * vec4(transformed, 1.0)).y) * perUnit;');
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <common>', '#include <common>\nvarying float vDeep;')
          .replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a *= 0.3 * pow(clamp(1.0 - vDeep / 0.9, 0.0, 1.0), 2.0);');
      };
      ghosts.set(m, g);
    }
    return ghosts.get(m);
  };

  const items = await Promise.all(MODELS.map(async (model, i) => {
    const it = { model, home: ORDER[i], turn: START_TURN };
    it.holder = new Group();
    it.spin = new Group();
    it.shade = new Group();
    await build[model](it.spin, it.shade);
    it.shade.visible = false;
    if (stencil) it.spin.traverse((o) => { if (o.isMesh) o.material = clip(o.material.clone()); });
    // A faint copy under the floor, fading with depth, as on the home page.
    it.mirrorSpin = it.spin.clone(true);
    it.mirrorSpin.traverse((o) => {
      if (!o.isMesh) return;
      o.material = ghost(o.material);
      o.renderOrder = stencil ? 2 : -1;
    });
    if (stencil) it.spin.traverse((o) => { if (o.isMesh) o.renderOrder = 3; });
    it.mirror = new Group();
    it.mirror.scale.y = -1;
    it.mirror.add(it.mirrorSpin);
    it.holder.add(it.spin, it.shade, it.mirror);
    if (extra) extra(it);
    it.pos = new Vector3();
    it.size = 0.01;
    root.add(it.holder);
    return it;
  }));

  // Where each model belongs: the featured one on the pedestal, the rest in their places.
  const target = (it, featured, open, v) => {
    const on = it === featured;
    const [x, z] = on ? [PED.x, PED.z] : (open ? HOMES.tight : HOMES.wide)[it.home];
    v.set(x, 0.01 * on, z);
    return SIZE[it.model] * (on ? 1.3 : 0.8);
  };
  // Places a model, and keeps its reflection under the floor.
  const pose = (it) => {
    it.holder.scale.setScalar(it.size);
    const sway = it.model === 'phone' || it.model === 'laptop';
    it.spin.rotation.y = sway ? Math.sin(it.turn * 1.3) * 0.5 : it.turn;
    it.mirrorSpin.rotation.y = it.spin.rotation.y;
    it.mirror.position.y = (-2 * it.holder.position.y) / Math.max(it.size, 0.01);
  };
  // Snaps every model to its place at once (no grow-in).
  const settle = (featured, open = false) => {
    const v = new Vector3();
    items.forEach((it) => {
      it.size = target(it, featured, open, v);
      it.pos.copy(v);
      it.placed = true;
      it.holder.position.copy(v);
      pose(it);
    });
    ped.rotation.z = featured.turn;
  };
  return { root, items, time, below, ped, target, pose, settle, mats, clip };
}
