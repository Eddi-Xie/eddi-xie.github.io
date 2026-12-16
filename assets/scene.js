// Home page: a dark 3D sandbox.
// - A grid floor that fades into the dark, and a camera that drifts with the pointer.
// - My SO-101 arm (open-source model, TheRobotStudio/SO-ARM100, Apache-2.0) moving a cube
//   back and forth between two spots, solved with inverse kinematics every frame.
// - Three screens standing on the floor behind it (Work, Skills, Life). Click one to open it.
// Without WebGL the page falls back to the plain links in the HTML.

import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, PlaneGeometry, BoxGeometry,
  MeshStandardMaterial, MeshBasicMaterial, ShaderMaterial, HemisphereLight, DirectionalLight,
  PointLight, Vector3, Vector2, Quaternion, Euler, Raycaster, Color, CanvasTexture,
  SRGBColorSpace, AdditiveBlending, DoubleSide, PMREMGenerator, ACESFilmicToneMapping,
  GLTFLoader, MeshoptDecoder, RoomEnvironment,
} from './vendor/three-gltf.min.js';

const canvas = document.querySelector('canvas.scene');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const SCREENS = [
  { name: 'Work', href: 'work.html', x: -0.47, img: 'assets/teleop-poster.jpg', focus: 0.36, tint: '#2F6BEA' },
  { name: 'Skills', href: 'skills.html', x: 0, web: true, tint: '#7A52E0' },
  { name: 'Life', href: 'life.html', x: 0.47, tint: '#E0477A' },
];
const SW = 0.3;   // screen width, metres
const SH = 0.46;  // screen height

// ---------- Screen artwork, drawn to a canvas ----------
const loadImage = (src) => new Promise((res) => {
  const im = new Image();
  im.onload = () => res(im);
  im.onerror = () => res(null);
  im.src = src;
});

async function artwork(s) {
  const W = 640;
  const H = Math.round((W * SH) / SW);
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  g.fillStyle = '#12141A';
  g.fillRect(0, 0, W, H);

  if (s.img) {
    const im = await loadImage(s.img);
    if (im) {
      const k = H / im.height;
      const w = im.width * k;
      g.globalAlpha = 0.9;
      g.drawImage(im, -(w - W) * s.focus, 0, w, H);
      g.globalAlpha = 1;
    }
  } else if (s.web) {
    // A small skills web.
    const cols = ['#7A52E0', '#2F6BEA', '#2E9E63', '#E0752F', '#D19A1F', '#E0477A'];
    const cx = W / 2;
    const cy = H * 0.4;
    g.lineWidth = 2;
    cols.forEach((col, i) => {
      const a = -Math.PI / 2 + (i * Math.PI) / 3 + 0.3;
      const x1 = cx + 120 * Math.cos(a);
      const y1 = cy + 120 * Math.sin(a);
      g.strokeStyle = col;
      g.fillStyle = col;
      g.globalAlpha = 0.55;
      g.beginPath(); g.moveTo(cx, cy); g.lineTo(x1, y1); g.stroke();
      [-0.45, 0, 0.45].forEach((d, j) => {
        const r = 205 + ((i * 7 + j * 13) % 5) * 9;
        const x2 = cx + r * Math.cos(a + d);
        const y2 = cy + r * Math.sin(a + d);
        g.globalAlpha = 0.45;
        g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
        g.globalAlpha = 1;
        g.beginPath(); g.arc(x2, y2, 6 + ((i + j) % 3) * 2, 0, 7); g.fill();
      });
      g.globalAlpha = 1;
      g.beginPath(); g.arc(x1, y1, 13, 0, 7); g.fill();
    });
    g.fillStyle = '#F1F3F8';
    g.beginPath(); g.arc(cx, cy, 22, 0, 7); g.fill();
  } else {
    // Placeholder wash until the real photos are in.
    [['#E0477A', 0.2, 0.2], ['#2E9E63', 0.8, 0.45], ['#E0752F', 0.3, 0.7]].forEach(([col, x, y]) => {
      const r = g.createRadialGradient(W * x, H * y, 0, W * x, H * y, W * 0.7);
      r.addColorStop(0, `${col}88`);
      r.addColorStop(1, `${col}00`);
      g.fillStyle = r;
      g.fillRect(0, 0, W, H);
    });
  }

  // Dark gradient at the bottom, then the title on it.
  const fade = g.createLinearGradient(0, H * 0.5, 0, H);
  fade.addColorStop(0, 'rgba(10,11,15,0)');
  fade.addColorStop(0.75, 'rgba(10,11,15,0.88)');
  g.fillStyle = fade;
  g.fillRect(0, 0, W, H);
  g.fillStyle = '#F4F6FA';
  g.font = '400 124px "Instrument Serif", Georgia, serif';
  g.textBaseline = 'alphabetic';
  g.fillText(s.name, 44, H - 58);

  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// ---------- Shaders ----------
const screenVert = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;
const screenFrag = `
  uniform sampler2D map;
  uniform float hover;
  uniform float mirror;
  uniform vec2 size;
  varying vec2 vUv;
  float box(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
  void main() {
    vec3 col = texture2D(map, vUv).rgb * (0.9 + 0.22 * hover);
    // Rounded corners, no border.
    vec2 p = (vUv - 0.5) * size;
    float d = box(p, size * 0.5, 0.012);
    float a = smoothstep(0.0, -0.0015, d);
    // The copy under the floor is a faint reflection that fades with depth.
    a *= mix(1.0, 0.22 * pow(1.0 - vUv.y, 2.5), mirror);
    gl_FragColor = vec4(col, a);
    #include <colorspace_fragment>
  }`;

const gridVert = `
  varying vec3 vP;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vP = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }`;
const gridFrag = `
  varying vec3 vP;
  uniform vec3 glow[3];
  uniform vec3 glowCol[3];
  float lines(vec2 p, float cell) {
    vec2 q = p / cell;
    vec2 g = abs(fract(q - 0.5) - 0.5) / fwidth(q);
    return 1.0 - min(min(g.x, g.y), 1.0);
  }
  void main() {
    vec2 p = vP.xz;
    float d = length(p - vec2(0.0, 0.1));
    float fade = exp(-d * 1.7);
    float minor = lines(p, 0.05);
    float major = lines(p, 0.25);
    vec2 c = (fract(p / 0.05 - 0.5) - 0.5) * 0.05;
    float dotv = smoothstep(0.0045, 0.002, length(c));
    vec3 col = vec3(0.62, 0.68, 0.82) * (minor * 0.055 + major * 0.1 + dotv * 0.2) * fade;
    // Light spilling from the screens onto the floor.
    for (int i = 0; i < 3; i++) {
      float gd = length((p - glow[i].xz) * vec2(1.0, 0.55));
      col += glowCol[i] * exp(-gd * 8.0) * 0.07;
    }
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }`;

async function start() {
  const renderer = new WebGLRenderer({ canvas, antialias: true });
  renderer.setClearColor(0x0b0c10);
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  const scene = new Scene();
  const camera = new PerspectiveCamera(32, 1, 0.01, 30);
  // Soft studio reflections, so the plastic and the servos read as real materials.
  const pmrem = new PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.45;

  scene.add(new HemisphereLight(0xcfd8ff, 0x0b0c10, 0.7));
  const key = new DirectionalLight(0xdfe6ff, 2.0);
  key.position.set(-0.5, 1.4, 1.0);
  scene.add(key);
  const rimA = new PointLight(0x4f7dff, 1.1, 3, 1.6);
  rimA.position.set(-0.3, 0.4, 0.1);
  scene.add(rimA);
  const rimB = new PointLight(0xff4f9a, 1.4, 3, 1.6);
  rimB.position.set(0.85, 0.35, 0.05);
  scene.add(rimB);

  // ---------- Floor ----------
  const floor = new Mesh(new PlaneGeometry(14, 14), new ShaderMaterial({
    vertexShader: gridVert,
    fragmentShader: gridFrag,
    blending: AdditiveBlending,
    transparent: true,
    depthWrite: false,
    uniforms: {
      glow: { value: SCREENS.map((s) => new Vector3(s.x, 0, -0.36 + Math.abs(s.x) * 0.22)) },
      glowCol: { value: SCREENS.map((s) => new Color(s.tint)) },
    },
  }));
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);

  // ---------- Screens ----------
  if (document.fonts && document.fonts.load) await document.fonts.load('400 124px "Instrument Serif"').catch(() => {});
  const screens = await Promise.all(SCREENS.map(async (s) => {
    const uniforms = {
      map: { value: await artwork(s) },
      hover: { value: 0 },
      mirror: { value: 0 },
      size: { value: new Vector2(SW, SH) },
    };
    const mat = new ShaderMaterial({ vertexShader: screenVert, fragmentShader: screenFrag, transparent: true, side: DoubleSide, uniforms });
    const m = new Mesh(new PlaneGeometry(SW, SH), mat);
    // The screens stand on the floor, in a shallow arc.
    m.position.set(s.x, SH / 2 + 0.004, -0.42 + Math.abs(s.x) * 0.22);
    m.rotation.y = -s.x * 0.55;
    m.userData = { ...s, hover: 0 };
    scene.add(m);
    const refl = new Mesh(m.geometry, new ShaderMaterial({
      vertexShader: screenVert,
      fragmentShader: screenFrag,
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      uniforms: { ...uniforms, mirror: { value: 1 } },
    }));
    refl.position.copy(m.position).y = -SH / 2 - 0.004;
    refl.rotation.y = m.rotation.y;
    refl.scale.y = -1;
    scene.add(refl);
    return m;
  }));

  // ---------- Arm ----------
  const base = './assets/arm/';
  const [gltf, joints] = await Promise.all([
    new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`${base}so101.glb`),
    fetch(`${base}so101-joints.json`).then((r) => r.json()),
  ]);
  const mats = {
    printed: new MeshStandardMaterial({ color: 0x272b34, roughness: 0.48, metalness: 0.15 }),
    servo: new MeshStandardMaterial({ color: 0x08090b, roughness: 0.32, metalness: 0.4 }),
    jaw: new MeshStandardMaterial({ color: 0x2f6bea, roughness: 0.45, metalness: 0.05, emissive: 0x0a1a44 }),
  };
  const links = {};
  const linkOf = (name) => (links[name] ||= new Group());
  gltf.scene.updateMatrixWorld(true);
  const parts = [];
  gltf.scene.traverse((o) => { if (o.name.includes('__')) parts.push(o); });
  parts.forEach((node) => {
    const [lname, kind] = node.name.split('__');
    node.matrixWorld.decompose(node.position, node.quaternion, node.scale);
    const mat = lname.startsWith('moving_jaw') ? mats.jaw : mats[kind === 'servo' ? 'servo' : 'printed'];
    node.traverse((o) => { if (o.isMesh) o.material = mat; });
    linkOf(lname).add(node);
  });
  const J = {};
  joints.forEach((j) => {
    const origin = new Group();
    origin.position.fromArray(j.xyz);
    origin.quaternion.setFromEuler(new Euler(j.rpy[0], j.rpy[1], j.rpy[2], 'ZYX'));
    const turn = new Group();
    origin.add(turn);
    turn.add(linkOf(j.child));
    linkOf(j.parent).add(origin);
    J[j.name] = { turn, lower: j.lower, upper: j.upper, q: 0 };
  });
  const robot = new Group();
  robot.add(linkOf('base_link'));
  robot.rotation.x = -Math.PI / 2; // URDF is z-up
  const mount = new Group();
  mount.rotation.y = -Math.PI;     // zero pose reaches to the left, toward the cube
  mount.position.set(0.43, 0, 0.5);
  mount.scale.setScalar(1.1);
  mount.add(robot);
  scene.add(mount);

  const tip = linkOf('gripper_frame_link');
  const wrist = J.wrist_flex.turn;
  const set = (name, q) => {
    const j = J[name];
    j.q = Math.min(j.upper, Math.max(j.lower, q));
    j.turn.rotation.z = j.q;
  };
  set('shoulder_lift', -0.6);
  set('elbow_flex', 0.7);
  set('wrist_flex', 1.2);
  set('gripper', 1.0);
  scene.updateMatrixWorld(true);
  const toolLen = tip.getWorldPosition(new Vector3()).distanceTo(wrist.getWorldPosition(new Vector3()));

  // Cyclic coordinate descent: turn each joint a little so `effector` moves toward `goal`.
  const jp = new Vector3();
  const ep = new Vector3();
  const axis = new Vector3();
  const a = new Vector3();
  const b = new Vector3();
  const q = new Quaternion();
  const ccd = (chain, effector, goal, gain) => {
    chain.forEach((name) => {
      const j = J[name];
      mount.updateMatrixWorld(true);
      j.turn.getWorldPosition(jp);
      effector.getWorldPosition(ep);
      j.turn.getWorldQuaternion(q);
      axis.set(0, 0, 1).applyQuaternion(q).normalize();
      a.subVectors(ep, jp).projectOnPlane(axis);
      b.subVectors(goal, jp).projectOnPlane(axis);
      if (a.lengthSq() < 1e-8 || b.lengthSq() < 1e-8) return;
      const sign = Math.sign(axis.dot(a.clone().cross(b)));
      set(name, j.q + Math.min(a.angleTo(b), 0.3) * sign * gain);
    });
  };
  const wristGoal = new Vector3();
  const solve = (target) => {
    // Put the wrist straight above the target, then point the gripper down at it.
    wristGoal.copy(target).y += toolLen;
    for (let i = 0; i < 3; i += 1) {
      ccd(['elbow_flex', 'shoulder_lift', 'shoulder_pan'], wrist, wristGoal, 0.6);
      ccd(['wrist_flex'], tip, target, 0.8);
    }
  };

  // ---------- The task: carry a cube between two spots ----------
  const CUBE = 0.04;
  const cube = new Mesh(new BoxGeometry(CUBE, CUBE, CUBE), new MeshStandardMaterial({ color: 0xd6263c, roughness: 0.35, metalness: 0.05, emissive: 0x3a0610 }));
  const spots = [new Vector3(0.2, 0, 0.55), new Vector3(0.25, 0, 0.34)];
  cube.position.copy(spots[0]).y = CUBE / 2;
  scene.add(cube);
  const pad = (p) => {
    const m = new Mesh(new PlaneGeometry(0.08, 0.08), new MeshBasicMaterial({ color: 0xd6263c, transparent: true, opacity: 0.16, blending: AdditiveBlending, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    m.position.set(p.x, 0.0005, p.z);
    scene.add(m);
  };
  spots.forEach(pad);

  // Soft contact shadows, so the arm and the cube sit on the floor instead of floating.
  const shadowMat = () => new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { strength: { value: 0.85 } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform float strength; varying vec2 vUv; void main() { float d = length(vUv - 0.5) * 2.0; gl_FragColor = vec4(0.0, 0.0, 0.0, strength * smoothstep(1.0, 0.15, d)); }',
  });
  const shadow = (size) => {
    const m = new Mesh(new PlaneGeometry(size, size), shadowMat());
    m.rotation.x = -Math.PI / 2;
    m.position.y = 0.001;
    m.renderOrder = 2;
    scene.add(m);
    return m;
  };
  const armShadow = shadow(0.34);
  armShadow.position.x = mount.position.x;
  armShadow.position.z = mount.position.z;
  const cubeShadow = shadow(CUBE * 3.2);

  const GRASP = CUBE * 0.62;  // tip height when holding the cube on the floor
  const HOVER = 0.12;
  const target = tip.getWorldPosition(new Vector3());
  const goal = target.clone();
  const tipPos = new Vector3();
  const held = new Vector3();
  let from = 0;
  let step = 0;
  let wait = 0.6;
  let jaw = 1.0;
  let jawGoal = 1.0;
  let holding = false;
  const at = (i, h) => goal.copy(spots[i]).setY(h);
  const steps = [
    () => { at(from, HOVER); jawGoal = 1.0; },
    () => { at(from, GRASP); },
    () => { jawGoal = 0.12; wait = 0.45; },
    () => { holding = true; held.copy(cube.position).sub(tip.getWorldPosition(tipPos)); at(from, HOVER); },
    () => { at(1 - from, HOVER); },
    () => { at(1 - from, GRASP); },
    () => { holding = false; cube.position.set(spots[1 - from].x, CUBE / 2, spots[1 - from].z); jawGoal = 1.0; wait = 0.4; },
    () => { at(1 - from, HOVER); },
    () => { goal.set(0.27, 0.2, 0.48); wait = 1.4; from = 1 - from; },
  ];
  steps[0]();
  const task = (dt) => {
    target.lerp(goal, 1 - Math.exp(-dt * 4.2));
    jaw += (jawGoal - jaw) * (1 - Math.exp(-dt * 9));
    set('gripper', jaw);
    solve(target);
    if (holding) {
      cube.position.copy(tip.getWorldPosition(tipPos)).add(held);
      cube.rotation.y = -J.shoulder_pan.q;
    } else {
      cube.rotation.y += (0 - cube.rotation.y) * 0.2;
    }
    cubeShadow.position.x = cube.position.x;
    cubeShadow.position.z = cube.position.z;
    cubeShadow.material.uniforms.strength.value = 0.85 / (1 + (cube.position.y - CUBE / 2) * 14);
    wait -= dt;
    if (target.distanceTo(goal) < 0.004 && wait <= 0) {
      step = (step + 1) % steps.length;
      steps[step]();
    }
  };

  // ---------- Camera: frames the three screens, and drifts with the pointer ----------
  const look = new Vector3(0, 0.2, -0.1);
  const home = new Vector3(0, 0.3, 1.25);
  const resize = () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // Narrow windows step back so all three screens stay in view.
    const fit = Math.max(1, 1.75 / camera.aspect);
    home.set(0, 0.3 + (fit - 1) * 0.12, 1.25 * fit);
    camera.updateProjectionMatrix();
  };
  resize();
  window.addEventListener('resize', resize);

  const mouse = new Vector2();
  const eased = new Vector2();
  const ray = new Raycaster();
  let hot = null;
  let moved = false;
  const pick = (e) => {
    mouse.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
    moved = true;
  };
  const overUi = (e) => e.target.closest && e.target.closest('a, button');
  window.addEventListener('pointermove', pick, { passive: true });
  window.addEventListener('pointerdown', pick, { passive: true });
  window.addEventListener('click', (e) => {
    if (overUi(e)) return;
    pick(e);
    ray.setFromCamera(mouse, camera);
    const hit = ray.intersectObjects(screens)[0];
    if (hit) location.href = hit.object.userData.href;
  });

  let prev = performance.now();
  const frame = (now) => {
    const dt = Math.min(0.05, (now - prev) / 1000);
    prev = now;
    if (!document.hidden) {
      eased.lerp(mouse, 1 - Math.exp(-dt * 3.5));
      camera.position.set(home.x + eased.x * 0.2, home.y + eased.y * 0.07, home.z - Math.abs(eased.x) * 0.03);
      camera.lookAt(look.x + eased.x * 0.03, look.y + eased.y * 0.015, look.z);
      camera.updateMatrixWorld();

      if (moved) {
        ray.setFromCamera(mouse, camera);
        const hit = ray.intersectObjects(screens)[0];
        hot = hit ? hit.object : null;
        document.body.style.cursor = hot ? 'pointer' : '';
      }
      screens.forEach((m) => {
        const u = m.userData;
        u.hover += ((m === hot ? 1 : 0) - u.hover) * (1 - Math.exp(-dt * 9));
        m.material.uniforms.hover.value = u.hover;
      });
      if (!reduced) task(dt);
      renderer.render(scene, camera);
    }
    requestAnimationFrame(frame);
  };
  if (reduced) { for (let i = 0; i < 40; i += 1) task(0.03); }
  requestAnimationFrame(frame);
  document.body.classList.add('scene-ready');
}

if (canvas) start().catch((err) => { console.warn(err); document.body.classList.add('no-scene'); });
