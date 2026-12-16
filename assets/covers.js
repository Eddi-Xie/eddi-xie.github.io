// Work page covers: a simple model of each project, in black, turning slowly.
// One WebGL renderer draws every visible card in turn and copies the picture into that
// card's own canvas. The still picture in the HTML shows until the model is ready, and
// stays if WebGL is missing or the visitor asked for reduced motion.
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, PlaneGeometry, BoxGeometry, CylinderGeometry,
  MeshStandardMaterial, MeshBasicMaterial, HemisphereLight, DirectionalLight, CanvasTexture,
  SRGBColorSpace, PMREMGenerator, ACESFilmicToneMapping, GLTFLoader, MeshoptDecoder, RoomEnvironment, Euler,
} from './vendor/three-gltf.min.js';

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const pics = [...document.querySelectorAll('.wk-pic[data-model]')];

const M = (color, o = {}) => new MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.05, ...o });
const WHITE = M(0x15171c, { roughness: 0.42, metalness: 0.25 });   // the main body colour: black
const DARK = M(0x30343d, { roughness: 0.5, metalness: 0.2 });      // second tone: dark grey
const BLUE = M(0x2f6bea, { roughness: 0.45 });
const GREY = M(0x6a7386, { roughness: 0.5, metalness: 0.2 });
const box = (w, h, d, m, x = 0, y = 0, z = 0) => { const o = new Mesh(new BoxGeometry(w, h, d), m); o.position.set(x, y, z); return o; };
const cyl = (r, h, m, x = 0, y = 0, z = 0, r2 = r) => { const o = new Mesh(new CylinderGeometry(r2, r, h, 40), m); o.position.set(x, y, z); return o; };
const shadow = (rx, rz, y = 0, a = 0.3) => {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  gr.addColorStop(0, `rgba(30,45,95,${a + 0.12})`);
  gr.addColorStop(1, 'rgba(30,45,95,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 256, 256);
  const p = new Mesh(new PlaneGeometry(rx * 2, rz * 2), new MeshBasicMaterial({ map: new CanvasTexture(c), transparent: true, depthWrite: false }));
  p.rotation.x = -Math.PI / 2;
  p.position.y = y;
  return p;
};
const screenTex = (src, ratio, pos = 0) => new Promise((res) => {
  const im = new Image();
  im.onload = () => {
    const c = document.createElement('canvas');
    c.width = 640;
    c.height = Math.round(640 * ratio);
    const g = c.getContext('2d');
    g.fillStyle = '#fff';
    g.fillRect(0, 0, c.width, c.height);
    const s = Math.max(c.width / im.width, c.height / im.height);
    g.drawImage(im, (c.width - im.width * s) / 2, (c.height - im.height * s) * pos, im.width * s, im.height * s);
    const t = new CanvasTexture(c);
    t.colorSpace = SRGBColorSpace;
    t.anisotropy = 8;
    res(t);
  };
  im.onerror = () => res(null);
  im.src = src;
});

// Each builder fills `g` (the part that turns) and `floor` (the shadow, which stays put),
// and returns where the camera sits and looks.
const build = {
  async drone(g, floor) {
    [45, -45].forEach((a) => { const arm = box(1.5, 0.045, 0.085, WHITE, 0, 0.42, 0); arm.rotation.y = (a * Math.PI) / 180; g.add(arm); });
    [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([sx, sz], i) => {
      const x = sx * 0.53, z = sz * 0.53;
      g.add(cyl(0.075, 0.11, DARK, x, 0.49, z), cyl(0.02, 0.05, GREY, x, 0.565, z));
      g.add(cyl(0.3, 0.006, new MeshStandardMaterial({ color: 0x2f6bea, transparent: true, opacity: 0.16, roughness: 0.3 }), x, 0.59, z));
      const blade = box(0.58, 0.008, 0.05, i % 2 ? WHITE : BLUE, x, 0.592, z); blade.rotation.y = 0.5 + i; g.add(blade);
      const leg = cyl(0.014, 0.42, GREY, sx * 0.24, 0.2, sz * 0.2); leg.rotation.z = -sx * 0.25; g.add(leg);
    });
    g.add(box(0.5, 0.11, 0.3, WHITE, 0, 0.42, 0), box(0.36, 0.03, 0.22, DARK, 0, 0.49, 0), box(0.24, 0.07, 0.13, BLUE, -0.02, 0.54, 0));
    g.add(box(0.07, 0.03, 0.6, GREY, 0.29, 0.015, 0), box(0.07, 0.03, 0.6, GREY, -0.29, 0.015, 0));
    g.add(box(0.1, 0.1, 0.12, DARK, 0.3, 0.37, 0)); const lens = cyl(0.035, 0.05, BLUE, 0.37, 0.37, 0); lens.rotation.z = Math.PI / 2; g.add(lens);
    floor.add(shadow(1.2, 1.2)); return { eye: [3.3, 2.3, 3.9], look: [0, 0.3, 0] };
  },
  async printer(g, floor) {
    const P = 0.05;
    [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([sx, sz]) => g.add(box(P, 1.3, P, WHITE, sx * 0.6, 0.65, sz * 0.5)));
    [1, -1].forEach((s) => { g.add(box(1.25, P, P, WHITE, 0, 1.3, s * 0.5), box(P, P, 1.05, WHITE, s * 0.6, 1.3, 0), box(1.25, P, P, WHITE, 0, 0.03, s * 0.5), box(P, P, 1.05, WHITE, s * 0.6, 0.03, 0)); });
    g.add(box(0.95, 0.03, 0.8, DARK, 0, 0.2, 0), box(0.85, 0.012, 0.7, GREY, 0, 0.222, 0));
    g.add(box(1.2, 0.045, 0.06, GREY, 0, 0.98, 0.05));
    g.add(box(0.2, 0.16, 0.12, DARK, 0.05, 0.9, 0.05));
    [-1, 1].forEach((s) => { const syr = cyl(0.035, 0.36, s < 0 ? BLUE : WHITE, 0.05 + s * 0.085, 0.86, 0.14); syr.rotation.z = s * 0.38; g.add(syr); });
    g.add(cyl(0.012, 0.16, GREY, 0.05, 0.62, 0.14, 0.03));
    // the printed phantom: layers that fade from white to blue
    for (let i = 0; i < 9; i += 1) { const k = i / 8; const col = (Math.round(230 - 183 * k) << 16) | (Math.round(234 - 127 * k) << 8) | Math.round(243 - 9 * k); g.add(cyl(0.17 - i * 0.006, 0.03, M(col), 0.05, 0.245 + i * 0.03, 0.14)); }
    // UV lamp
    g.add(box(0.3, 0.05, 0.12, DARK, -0.35, 1.2, 0), box(0.26, 0.012, 0.09, M(0x8fb1ff, { emissive: 0x2f6bea, emissiveIntensity: 0.8 }), -0.35, 1.172, 0));
    floor.add(shadow(1.25, 1.1)); return { eye: [3.6, 2.4, 4.6], look: [0, 0.62, 0] };
  },
  async shutter(g, floor) {
    const w = 1.1, h = 1.5, t = 0.07;
    g.add(box(t, h, 0.1, WHITE, -w / 2, h / 2, 0), box(t, h, 0.1, WHITE, w / 2, h / 2, 0), box(w + t, t, 0.1, WHITE, 0, h, 0), box(w + t, t, 0.1, WHITE, 0, 0.035, 0));
    for (let i = 0; i < 10; i += 1) { const l = box(w - t - 0.02, 0.012, 0.13, WHITE, 0, 0.16 + i * 0.137, 0); l.rotation.x = -0.75; g.add(l); }
    g.add(box(0.018, h - 0.25, 0.018, GREY, 0.28, h / 2, 0.075));
    const motor = cyl(0.04, 0.26, BLUE, w / 2, 0.36, 0.0); g.add(motor, box(0.1, 0.1, 0.11, DARK, w / 2, 0.55, 0));
    floor.add(shadow(1.1, 0.7)); return { eye: [2.3, 1.5, 4.3], look: [0, 0.76, 0] };
  },
  async phone(g, floor) {
    const tex = await screenTex('assets/coddle-poster.jpg', 2.05, 0);
    const p = new Group();
    p.add(box(0.62, 1.3, 0.06, WHITE), box(0.56, 1.22, 0.004, new MeshBasicMaterial({ map: tex, toneMapped: false }), 0, 0, 0.032));
    p.position.y = 0.72; p.rotation.set(-0.16, -0.38, 0.05); g.add(p);
    floor.add(shadow(0.75, 0.45, 0, 0.26)); return { eye: [0.9, 1.05, 3.9], look: [0, 0.7, 0] };
  },
  async laptop(g, floor) {
    const tex = await screenTex('assets/lockin-career.jpg', 0.63, 0);
    g.add(box(1.5, 0.045, 1.0, WHITE, 0, 0.022, 0), box(1.3, 0.004, 0.5, DARK, 0, 0.047, -0.14), box(0.46, 0.004, 0.26, GREY, 0, 0.047, 0.32));
    const lid = new Group(); lid.position.set(0, 0.045, -0.5); lid.rotation.x = -0.28;
    lid.add(box(1.5, 0.98, 0.03, WHITE, 0, 0.49, 0), box(1.4, 0.88, 0.004, new MeshBasicMaterial({ map: tex, toneMapped: false }), 0, 0.5, 0.017));
    g.add(lid); floor.add(shadow(1.3, 1.0)); return { eye: [2.6, 1.9, 4.6], look: [0, 0.42, -0.1] };
  },
  async arm(g, floor) {
    const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('assets/arm/so101.glb');
    const joints = await fetch('assets/arm/so101-joints.json').then((r) => r.json());
    const links = {}; const linkOf = (n) => (links[n] ||= new Group());
    gltf.scene.updateMatrixWorld(true); const parts = [];
    gltf.scene.traverse((o) => { if (o.name.includes('__')) parts.push(o); });
    parts.forEach((node) => { const [lname, kind] = node.name.split('__'); node.matrixWorld.decompose(node.position, node.quaternion, node.scale); const mat = lname.startsWith('moving_jaw') ? BLUE : kind === 'servo' ? DARK : WHITE; node.traverse((o) => { if (o.isMesh) o.material = mat; }); linkOf(lname).add(node); });
    const J = {};
    joints.forEach((j) => { const origin = new Group(); origin.position.fromArray(j.xyz); origin.quaternion.setFromEuler(new Euler(j.rpy[0], j.rpy[1], j.rpy[2], 'ZYX')); const turn = new Group(); origin.add(turn); turn.add(linkOf(j.child)); linkOf(j.parent).add(origin); J[j.name] = turn; });
    const q = { shoulder_pan: 0.4, shoulder_lift: -0.6, elbow_flex: 0.9, wrist_flex: 0.6, wrist_roll: 0, gripper: 0.5 };
    Object.entries(q).forEach(([k, v]) => { if (J[k]) J[k].rotation.z = v; });
    const robot = new Group(); robot.add(linkOf('base_link')); robot.rotation.x = -Math.PI / 2; robot.scale.setScalar(4); robot.position.x = -0.3; g.add(robot);
    floor.add(shadow(1.1, 1.0)); return { eye: [2.5, 1.45, 3.3], look: [0, 0.45, 0] };
  },
};
// The phone and the laptop only have a front, so they sway instead of turning right round.
const SWAY = { phone: 0.55, laptop: 0.5 };

async function start() {
  if (!pics.length) return;
  let renderer;
  try {
    renderer = new WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  } catch (err) { return; }
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;
  const env = new PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  const cards = [];
  await Promise.all(pics.map(async (pic, i) => {
    const name = pic.dataset.model;
    if (!build[name]) return;
    const scene = new Scene();
    scene.environment = env;
    scene.add(new HemisphereLight(0xffffff, 0xc9d6f2, 1.0));
    const sun = new DirectionalLight(0xffffff, 2.2);
    sun.position.set(2, 4, 3);
    scene.add(sun);
    const g = new Group();
    const floor = new Group();
    scene.add(g, floor);
    const view = await build[name](g, floor);
    const cam = new PerspectiveCamera(26, 0.9, 0.05, 50);
    cam.position.set(...view.eye);
    cam.lookAt(...view.look);
    const canvas = document.createElement('canvas');
    canvas.className = 'wk-3d';
    canvas.setAttribute('aria-hidden', 'true');
    pic.insertBefore(canvas, pic.querySelector('.wk-real'));
    cards.push({ pic, name, scene, g, cam, canvas, ctx: canvas.getContext('2d'), seen: true, turn: i * 0.9, drawn: false });
  }));
  const io = new IntersectionObserver((es) => es.forEach((e) => { const c = cards.find((k) => k.pic === e.target); if (c) c.seen = e.isIntersecting; }), { rootMargin: '80px' });
  cards.forEach((c) => io.observe(c.pic));

  let prev = performance.now();
  const frame = (now) => {
    const dt = Math.min(0.05, (now - prev) / 1000);
    prev = now;
    if (!document.hidden) {
      cards.forEach((c) => {
        if (!c.seen && c.drawn) return;
        const r = c.pic.getBoundingClientRect();
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const w = Math.max(2, Math.round(r.width * dpr));
        const h = Math.max(2, Math.round(r.height * dpr));
        if (c.canvas.width !== w || c.canvas.height !== h) { c.canvas.width = w; c.canvas.height = h; }
        renderer.setSize(w, h, false);
        c.cam.aspect = w / h;
        c.cam.updateProjectionMatrix();
        c.turn += dt * 0.32;                       // one full turn in about 20 seconds
        c.g.rotation.y = SWAY[c.name] ? Math.sin(c.turn * 1.4) * SWAY[c.name] : c.turn;
        renderer.render(c.scene, c.cam);
        c.ctx.clearRect(0, 0, w, h);
        c.ctx.drawImage(renderer.domElement, 0, 0);
        if (!c.drawn) { c.drawn = true; c.pic.classList.add('live'); }
      });
    }
    if (!reduced) requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
start();
