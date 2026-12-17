// Home page: a light 3D sandbox.
// - A grid floor that fades into the haze, drifting dots, and a view that moves with the pointer.
// - My SO-101 arm (open-source model, TheRobotStudio/SO-ARM100, Apache-2.0) on a floor rail,
//   carrying a cube. Left alone it takes the cube from screen to screen; hover a screen and it
//   brings the cube to that screen. The motion is inverse kinematics, solved every frame.
// - A camera overhead that keeps the gripper in frame and shows its live picture, like the
//   gripper-tracking camera in my active-vision project.
// - Three screens (Projects, Skills, Life). Click one to open it. The Skills and Projects
//   screens are windows: behind the glass is the real Skills web, or the real Projects floor,
//   and clicking steps through the glass on to the page.
// Without WebGL the page falls back to the plain links in the HTML.

import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, PlaneGeometry, BoxGeometry, CylinderGeometry,
  MeshStandardMaterial, MeshBasicMaterial, ShaderMaterial, HemisphereLight, DirectionalLight,
  PointLight, Vector3, Vector2, Quaternion, Euler, Raycaster, Color, CanvasTexture, VideoTexture,
  SRGBColorSpace, DoubleSide, PMREMGenerator, ACESFilmicToneMapping,
  WebGLRenderTarget, BufferGeometry, BufferAttribute, Points, PointsMaterial, Line, LineBasicMaterial,
  GLTFLoader, MeshoptDecoder, RoomEnvironment,
} from './vendor/three-gltf.min.js';
import { makeWorld, viewFor, FOV } from './stage-world.js?v=2';

const canvas = document.querySelector('canvas.scene');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const SCREENS = [
  { name: 'Projects', href: 'work.html', x: -0.47, portal: true, tint: '#2F6BEA' },
  { name: 'Skills', href: 'skills.html', x: 0, web: true, tint: '#2F6BEA' },
  { name: 'Life', href: 'life.html', x: 0.47, img: 'assets/life-muaythai-poster.jpg', video: 'assets/life-muaythai.mp4', focus: 0.5, tint: '#2F6BEA' },
];
const SW = 0.3;    // screen width, metres
const SH = 0.46;   // screen height
const FLOAT = 0.03; // how far the screens hover above the floor

// ---------- Screen artwork ----------
const loadImage = (src) => new Promise((res) => {
  const im = new Image();
  im.onload = () => res(im);
  im.onerror = () => res(null);
  im.src = src;
});
const loadVideo = (src) => new Promise((res) => {
  const v = document.createElement('video');
  Object.assign(v, { muted: true, loop: true, playsInline: true, preload: 'auto', src });
  v.setAttribute('muted', '');
  v.setAttribute('playsinline', '');
  const done = (ok) => res(ok ? v : null);
  v.addEventListener('canplay', () => v.play().then(() => done(true), () => done(false)), { once: true });
  v.addEventListener('error', () => done(false), { once: true });
  setTimeout(() => done(false), 6000);
});

const AW = 640;
const AH = Math.round((AW * SH) / SW);
const BLUE = '#2F6BEA';
const INK = '#14171C';
const PAPER = '#F7F9FD';
const PAGE_BG = '#F4F6FA';

// The inner pages' background: three soft glows over PAGE_BG (see body in styles.css), drawn
// for a window W x H in the canvas's current transform.
function pageGlows(g, W, H) {
  [[0.5, -0.1, 0.6, 0.5, 'rgba(120,165,255,0.35)'], [1, 0.3, 0.4, 0.4, 'rgba(160,190,255,0.22)'], [0, 0.8, 0.4, 0.5, 'rgba(170,200,255,0.2)']].forEach(([x, y, rx, ry, col]) => {
    g.save();
    g.translate(x * W, y * H);
    g.scale(rx * W, ry * H);
    const r = g.createRadialGradient(0, 0, 0, 0, 0, 1);
    r.addColorStop(0, col);
    r.addColorStop(0.7, col.replace(/[\d.]+\)$/, '0)'));
    g.fillStyle = r;
    g.fillRect(-1.2, -1.2, 2.4, 2.4);
    g.restore();
  });
}

// Each screen is a canvas (picture, bottom gradient, title). With a video, the canvas is
// see-through above the gradient and the clip plays behind it.
async function artwork(s, video) {
  const c = document.createElement('canvas');
  c.width = AW;
  c.height = AH;
  const g = c.getContext('2d');
  const im = s.img && !video ? await loadImage(s.img) : null;
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;

  // For the Skills screen, `show` fades the title out as the view steps through the glass.
  const draw = (show = 1) => {
    g.clearRect(0, 0, AW, AH);
    if (!video) {
      g.fillStyle = PAPER;
      g.fillRect(0, 0, AW, AH);
    }
    if (im) {
      const w = (im.width * AH) / im.height;
      g.drawImage(im, -(w - AW) * s.focus, 0, w, AH);
    } else if (s.web || s.portal) {
      // Only a soft glow: the web itself is real geometry behind the glass.
      const glow = g.createRadialGradient(AW / 2, AH * 0.4, 0, AW / 2, AH * 0.4, 430);
      glow.addColorStop(0, 'rgba(47,107,234,0.13)');
      glow.addColorStop(1, 'rgba(47,107,234,0)');
      g.fillStyle = glow;
      g.fillRect(0, 0, AW, AH);
    } else if (!video) {
      // Placeholder wash until the real clips are in.
      [['#E0477A', 0.2, 0.2], ['#2E9E63', 0.8, 0.45], ['#E0752F', 0.3, 0.7]].forEach(([col, x, y]) => {
        const r = g.createRadialGradient(AW * x, AH * y, 0, AW * x, AH * y, AW * 0.7);
        r.addColorStop(0, `${col}88`);
        r.addColorStop(1, `${col}00`);
        g.fillStyle = r;
        g.fillRect(0, 0, AW, AH);
      });
    }
    // The Projects and Skills screens draw their title on a separate layer, over the world
    // behind the glass (see titleLayer).
    if (s.portal || s.web) { t.needsUpdate = true; return; }
    const fade = g.createLinearGradient(0, AH * 0.5, 0, AH);
    fade.addColorStop(0, 'rgba(247,249,253,0)');
    fade.addColorStop(0.72, 'rgba(247,249,253,0.94)');
    g.globalAlpha = show;
    g.fillStyle = fade;
    g.fillRect(0, 0, AW, AH);
    g.fillStyle = INK;
    g.font = '400 124px "Instrument Serif", Georgia, serif';
    g.fillText(s.name, 44, AH - 58);
    g.globalAlpha = 1;
    t.needsUpdate = true;
  };
  draw();
  return { texture: t, draw: s.web ? draw : null };
}

// ---------- Shaders ----------
const basicVert = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;
const screenFrag = `
  uniform sampler2D map;
  uniform sampler2D clip;
  uniform float hasClip;
  uniform vec2 clipFit;   // x: centre of the visible strip, y: its width, in clip UVs
  uniform float hover;
  uniform float mirror;
  uniform float on;
  uniform vec2 size;
  varying vec2 vUv;
  float box(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
  void main() {
    vec4 art = texture2D(map, vUv);
    // Video frames arrive sRGB-encoded; decode them here so they are not brightened twice.
    vec3 film = pow(texture2D(clip, vec2(clipFit.x + (vUv.x - 0.5) * clipFit.y, vUv.y)).rgb, vec3(2.2));
    vec3 col = mix(art.rgb, mix(film, art.rgb, art.a), hasClip);
    // No tint at rest: a screen shows its picture as it is and only brightens a little on
    // hover (0.455 is where hover settles while stepping in, which stays at true brightness).
    col *= (1.0 + 0.1 * clamp((hover - 0.455) / 0.545, 0.0, 1.0)) * on;
    vec2 p = (vUv - 0.5) * size;
    float a = smoothstep(0.0, -0.0015, box(p, size * 0.5, 0.012)) * on;
    if (a < 0.01) discard;   // keeps the rounded corners out of the window mask
    // The copy under the floor is a faint reflection that fades with depth.
    a *= mix(1.0, 0.22 * pow(1.0 - vUv.y, 2.5), mirror);
    gl_FragColor = vec4(col, a);
    #include <colorspace_fragment>
  }`;

// The tracking camera's picture: its render, with corner brackets and a centre mark.
const feedFrag = `
  uniform sampler2D map;
  uniform float on;
  uniform vec2 size;
  varying vec2 vUv;
  float box(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
  void main() {
    vec3 col = texture2D(map, vUv).rgb;
    vec2 p = (vUv - 0.5) * size;
    vec2 q = abs(p);
    // Corner brackets around the tracked target.
    vec2 b = vec2(0.03, 0.03);
    float w = 0.0012;
    float bracket = step(abs(q.x - b.x), w) * step(b.y - 0.012, q.y) * step(q.y, b.y + w)
                  + step(abs(q.y - b.y), w) * step(b.x - 0.012, q.x) * step(q.x, b.x + w);
    float cross = step(q.x, w * 0.8) * step(q.y, 0.006) + step(q.y, w * 0.8) * step(q.x, 0.006);
    col = mix(col, vec3(0.03, 0.14, 0.82), clamp(bracket + cross, 0.0, 1.0) * 0.9);
    col *= 0.94 + 0.06 * sin(vUv.y * 420.0);
    float a = smoothstep(0.0, -0.0012, box(p, size * 0.5, 0.008)) * on;
    gl_FragColor = vec4(col * on, a);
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
  uniform float glowAmt[3];
  uniform float reveal;
  uniform float time;
  float lines(vec2 p, float cell) {
    vec2 q = p / cell;
    vec2 g = abs(fract(q - 0.5) - 0.5) / fwidth(q);
    return 1.0 - min(min(g.x, g.y), 1.0);
  }
  void main() {
    vec2 p = vP.xz;
    float d = length(p - vec2(0.0, 0.1));
    // The grid draws outward from the middle when the page opens.
    float fade = exp(-d * 1.7) * smoothstep(reveal, reveal - 0.5, d);
    // The grid drifts slowly toward the viewer, and a soft wave of brightness rolls
    // across its dots.
    vec2 q = p - time * vec2(0.004, 0.011);
    float minor = lines(q, 0.05);
    float major = lines(q, 0.25);
    vec2 c = (fract(q / 0.05 - 0.5) - 0.5) * 0.05;
    float wave = 0.5 + 0.5 * sin(q.x * 7.0 + q.y * 4.0 + time * 0.9);
    float dotv = smoothstep(0.0045, 0.002, length(c)) * (0.35 + 1.1 * wave);
    // Blue lines on the light floor, drawn as ink with their own transparency.
    float ink = (minor * 0.2 + major * 0.38 + dotv * 0.5) * fade;
    vec3 col = vec3(0.03, 0.14, 0.82) * ink;
    float alpha = ink;
    // Colour spilling from the screens onto the floor.
    for (int i = 0; i < 3; i++) {
      float gd = length((p - glow[i].xz) * vec2(1.0, 0.55));
      float ga = exp(-gd * 8.0) * 0.16 * glowAmt[i];
      col += glowCol[i] * ga;
      alpha += ga;
    }
    gl_FragColor = vec4(col / max(alpha, 0.0001), min(alpha, 1.0));
    #include <colorspace_fragment>
  }`;

// The Skills page's floor (floor.js draws the same pattern there: keep the two in step). It
// is in the web's drawing units: the web is the plane z = 0, the floor 360 units below its
// centre.
const SKILLS_FLOOR = `
  varying vec2 vP;
  uniform float time;
  uniform float on;
  uniform float boost;
  float lines(vec2 p, float cell) {
    vec2 q = p / cell;
    vec2 g = abs(fract(q - 0.5) - 0.5) / fwidth(q);
    return 1.0 - min(min(g.x, g.y), 1.0);
  }
  void main() {
    vec2 p = vP;
    float fade = exp(-length(p * vec2(0.55, 1.0)) * 0.0012) * 0.85;
    vec2 q = p - time * vec2(5.0, 14.0);
    float minor = lines(q, 64.0);
    float major = lines(q, 320.0);
    vec2 c = (fract(q / 64.0 - 0.5) - 0.5) * 64.0;
    float wave = 0.5 + 0.5 * sin(q.x * 0.0055 + q.y * 0.0031 + time * 0.9);
    float dotv = smoothstep(5.8, 2.6, length(c)) * (0.35 + 1.1 * wave);
    // Lines too fine to draw (toward the horizon) fade out instead of shimmering.
    vec2 wm = fwidth(q / 64.0);
    vec2 wM = fwidth(q / 320.0);
    float lm = 1.0 - smoothstep(0.2, 0.5, max(wm.x, wm.y));
    float lM = 1.0 - smoothstep(0.2, 0.5, max(wM.x, wM.y));
    float ink = min((minor * 0.2 * lm + major * 0.38 * lM + dotv * 0.5 * lm) * fade, 1.0) * on;
    ink = min(ink * boost, 1.0);
    if (ink < 0.002) discard;
    gl_FragColor = vec4(0.03, 0.14, 0.82, ink);
    #include <colorspace_fragment>
  }`;
const SK_F = 360;

const ease = (x) => { const k = Math.min(1, Math.max(0, x)); return 1 - (1 - k) ** 3; };

const GX = 0.0132;  // from the fixed fingertip to the middle of the gap between the jaws
const GZ = 0.02;   // how far above the fingertips the jaws hold it
const JC = 0.13;   // jaw angle when closed on the block

async function start() {
  const renderer = new WebGLRenderer({ canvas, antialias: true, stencil: true });
  renderer.setClearColor(0xe3eaf8);
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  const scene = new Scene();
  const camera = new PerspectiveCamera(32, 1, 0.01, 30);
  // Soft studio reflections, so the plastic and the servos read as real materials.
  const pmrem = new PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.45;

  const hemi = new HemisphereLight(0xffffff, 0xc9d6f2, 1.1);
  scene.add(hemi);
  const key = new DirectionalLight(0xdfe6ff, 2.0);
  key.position.set(-0.5, 1.4, 1.0);
  scene.add(key);
  const rimA = new PointLight(0x4f7dff, 1.1, 3, 1.6);
  rimA.position.set(-0.3, 0.4, 0.1);
  scene.add(rimA);
  const rimB = new PointLight(0xe9eeff, 1.0, 3, 1.6);
  rimB.position.set(0.85, 0.35, 0.05);
  scene.add(rimB);

  // ---------- Floor ----------
  const screenZ = (x) => -0.42 + Math.abs(x) * 0.22;
  const floorU = {
    glow: { value: SCREENS.map((s) => new Vector3(s.x, 0, screenZ(s.x) + 0.06)) },
    glowCol: { value: SCREENS.map((s) => new Color(s.tint)) },
    glowAmt: { value: [0, 0, 0] },
    reveal: { value: reduced ? 9 : 0 },
    time: { value: 0 },
  };
  const floor = new Mesh(new PlaneGeometry(14, 14), new ShaderMaterial({
    vertexShader: gridVert, fragmentShader: gridFrag, transparent: true, depthWrite: false, uniforms: floorU,
  }));
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);

  // A soft glow far behind everything, for depth.
  const haze = new Mesh(new PlaneGeometry(6, 2.6), new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { on: { value: 0 } },
    vertexShader: basicVert,
    fragmentShader: 'uniform float on; varying vec2 vUv; void main() { vec2 p = (vUv - vec2(0.5, 0.18)) * vec2(1.0, 1.9); float g = exp(-dot(p, p) * 9.0); gl_FragColor = vec4(1.0, 1.0, 1.0, g * 0.85 * on); }',
  }));
  haze.position.set(0, 0.9, -2.2);
  scene.add(haze);

  // Dots drifting slowly upward through the space.
  const DOTS = 220;
  const dotPos = new Float32Array(DOTS * 3);
  const dotSpeed = new Float32Array(DOTS);
  for (let i = 0; i < DOTS; i += 1) {
    dotPos[i * 3] = (Math.random() - 0.5) * 3.2;
    dotPos[i * 3 + 1] = Math.random() * 1.1;
    dotPos[i * 3 + 2] = -1.8 + Math.random() * 2.7;
    dotSpeed[i] = 0.004 + Math.random() * 0.012;
  }
  const dotGeo = new BufferGeometry();
  dotGeo.setAttribute('position', new BufferAttribute(dotPos, 3));
  const dots = new Points(dotGeo, new PointsMaterial({ color: 0x5b84e6, size: 0.006, transparent: true, opacity: 0, depthWrite: false }));
  scene.add(dots);

  // ---------- Screens ----------
  if (document.fonts && document.fonts.load) await document.fonts.load('400 124px "Instrument Serif"').catch(() => {});
  const blank = new CanvasTexture(document.createElement('canvas'));
  const screens = await Promise.all(SCREENS.map(async (s, i) => {
    const video = s.video && !reduced ? await loadVideo(s.video) : null;
    const art = await artwork(s, video);
    let clip = blank;
    let fit = new Vector2(0.5, 1);
    if (video) {
      clip = new VideoTexture(video);
      fit = new Vector2(s.focus, (SW / SH) / (video.videoWidth / video.videoHeight));
    }
    const uniforms = {
      map: { value: art.texture },
      clip: { value: clip },
      hasClip: { value: video ? 1 : 0 },
      clipFit: { value: fit },
      hover: { value: 0 },
      mirror: { value: 0 },
      on: { value: reduced ? 1 : 0 },
      size: { value: new Vector2(SW, SH) },
    };
    const mat = new ShaderMaterial({ vertexShader: basicVert, fragmentShader: screenFrag, transparent: true, side: DoubleSide, uniforms });
    const m = new Mesh(new PlaneGeometry(SW, SH), mat);
    m.position.set(s.x, SH / 2 + FLOAT, screenZ(s.x));
    m.rotation.y = -s.x * 0.55;
    m.userData = { ...s, i, hover: 0, art, uniforms };
    scene.add(m);
    const refl = new Mesh(m.geometry, new ShaderMaterial({
      vertexShader: basicVert, fragmentShader: screenFrag, transparent: true, depthWrite: false, side: DoubleSide,
      uniforms: { ...uniforms, mirror: { value: 1 } },
    }));
    refl.rotation.y = m.rotation.y;
    refl.scale.y = -1;
    scene.add(refl);
    m.userData.refl = refl;
    return m;
  }));

  // A screen's title and the soft fade under it, on a layer over whatever is behind its glass.
  // `from` and `to` are where the fade starts and where it is full, down the screen.
  const titleLayer = (m, from, to) => {
    const art = document.createElement('canvas');
    art.width = AW;
    art.height = AH;
    const g = art.getContext('2d');
    const fade = g.createLinearGradient(0, AH * from, 0, AH);
    fade.addColorStop(0, 'rgba(247,249,253,0)');
    fade.addColorStop((to - from) / (1 - from), 'rgba(247,249,253,0.94)');
    g.fillStyle = fade;
    g.fillRect(0, 0, AW, AH);
    g.fillStyle = INK;
    g.font = '400 124px "Instrument Serif", Georgia, serif';
    g.fillText(m.userData.name, 44, AH - 58);
    const tex = new CanvasTexture(art);
    tex.colorSpace = SRGBColorSpace;
    tex.anisotropy = 8;
    const U = { map: { value: tex }, on: m.userData.uniforms.on, size: m.userData.uniforms.size, show: { value: 1 } };
    const mesh = new Mesh(m.geometry, new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: U,
      vertexShader: basicVert,
      fragmentShader: `
        uniform sampler2D map;
        uniform float on;
        uniform float show;
        uniform vec2 size;
        varying vec2 vUv;
        float box(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
        void main() {
          vec4 c = texture2D(map, vUv);
          vec2 p = (vUv - 0.5) * size;
          float a = smoothstep(0.0, -0.0015, box(p, size * 0.5, 0.012)) * c.a * on * show;
          if (a < 0.003) discard;
          gl_FragColor = vec4(c.rgb, a);
          #include <colorspace_fragment>
        }`,
    }));
    mesh.position.z = 0.0008;
    mesh.renderOrder = 6;
    mesh.raycast = () => {};
    m.add(mesh);
    return { tex, U };
  };
  // A window screen's reflection on the floor: a picture of what is behind its glass (drawn a
  // few times a second), with `title` on top when the picture does not hold it, fading with
  // depth like the other screens' reflections.
  const reflLayer = (m, title) => {
    const U = { map: { value: blank }, title: { value: title }, on: m.userData.uniforms.on, hover: m.userData.uniforms.hover, size: m.userData.uniforms.size };
    m.userData.refl.material = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      uniforms: U,
      vertexShader: basicVert,
      fragmentShader: `
        uniform sampler2D map;
        uniform sampler2D title;
        uniform float on;
        uniform float hover;
        uniform vec2 size;
        varying vec2 vUv;
        float box(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
        void main() {
          vec4 w = texture2D(map, vUv);
          vec4 t = texture2D(title, vUv);
          vec3 col = mix(mix(vec3(0.93, 0.95, 0.99), w.rgb, w.a), t.rgb, t.a);
          col *= (1.0 + 0.1 * clamp((hover - 0.455) / 0.545, 0.0, 1.0)) * on;
          vec2 p = (vUv - 0.5) * size;
          float a = smoothstep(0.0, -0.0015, box(p, size * 0.5, 0.012)) * on * 0.22 * pow(1.0 - vUv.y, 2.5);
          if (a < 0.002) discard;
          gl_FragColor = vec4(col, a);
          #include <colorspace_fragment>
        }`,
    });
    return U;
  };
  // Square-on views of a screen's glass, for those pictures.
  const PEEK_D = 1.4;
  const peek = new PerspectiveCamera((2 * Math.atan(SH / 2 / PEEK_D) * 180) / Math.PI, SW / SH, 0.01, 30);
  const peekAt = new Vector3();
  const aimPeek = (m) => {
    m.getWorldPosition(peekAt);
    peek.position.set(Math.sin(m.rotation.y), 0, Math.cos(m.rotation.y)).multiplyScalar(PEEK_D).add(peekAt);
    peek.lookAt(peekAt);
  };

  // ---------- The Skills screen is a window onto the real Skills page ----------
  // The page is loaded out of sight, and its web is copied on to two sheets set back behind
  // the glass: the centre and the six areas on the near one, the skill groups on the far one.
  // The sheets are cut off by the screen's edge, so moving the view shows real depth. Stepping
  // in ends with both sheets lined up exactly as the page draws them.
  const sk = screens.find((m) => m.userData.web);
  const DEPTH = [0.05, 0.14];          // metres behind the glass
  const UX = 900;                      // half-size of a sheet, in the page's drawing units
  const UY = 520;
  const UP = 1.4;                      // canvas pixels per drawing unit
  const AX = 0;                        // where the web's centre sits on the glass
  const AY = SH * 0.1;
  const U_HOME = SW / 640;             // metres per unit at rest: centre and area names fill the screen
  sk.material.depthWrite = false;
  sk.material.stencilWrite = true;     // the glass marks its own pixels...
  sk.material.stencilRef = 1;
  sk.material.stencilFunc = 519;       // ALWAYS
  sk.material.stencilZPass = 7681;     // REPLACE
  sk.renderOrder = 1;
  const sheets = DEPTH.map((z, i) => {
    const c = document.createElement('canvas');
    c.width = UX * 2 * UP;
    c.height = UY * 2 * UP;
    const tex = new CanvasTexture(c);
    tex.colorSpace = SRGBColorSpace;
    tex.anisotropy = 8;
    const mesh = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({
      map: tex, transparent: true, depthWrite: false, toneMapped: false, opacity: 0,
      stencilWrite: true, stencilRef: 1, stencilFunc: 514,   // ...and the sheets draw only there (EQUAL)
    }));
    mesh.position.z = -z;
    mesh.renderOrder = 3 - i;
    mesh.visible = false;
    sk.add(mesh);
    return { mesh, c, tex, z };
  });
  // The Skills page's floor runs back behind the web, in the web's own units, scaled with
  // the sheets: stepping in ends on the page's own view of it.
  const skFloorU = { time: floorU.time, on: { value: 0 }, boost: { value: 1.6 } };
  const skFloor = new Group();
  const skFloorMesh = new Mesh(new PlaneGeometry(9000, 11000).translate(0, 2500, 0), new ShaderMaterial({
    vertexShader: 'varying vec2 vP; void main() { vP = vec2(position.x, -position.y); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: SKILLS_FLOOR,
    uniforms: skFloorU,
    transparent: true,
    depthWrite: false,
    stencilWrite: true,
    stencilRef: 1,
    stencilFunc: 514,   // EQUAL: only through the glass
  }));
  skFloorMesh.rotation.x = -Math.PI / 2;
  skFloorMesh.renderOrder = 1.5;     // after the glass, before the web
  skFloor.add(skFloorMesh);
  sk.add(skFloor);
  // The page's own background, behind the floor. It fades in while stepping in, so the view
  // lands on exactly the colours the page opens with; at rest the glass keeps its own look.
  const skSkyArt = document.createElement('canvas');
  skSkyArt.width = 768;
  skSkyArt.height = Math.round((768 * SH) / SW);
  const skSkyTex = new CanvasTexture(skSkyArt);
  skSkyTex.colorSpace = SRGBColorSpace;
  const skSky = new Mesh(new PlaneGeometry(SW, SH), new MeshBasicMaterial({
    map: skSkyTex, transparent: true, opacity: 0, depthWrite: false, toneMapped: false,
    stencilWrite: true, stencilRef: 1, stencilFunc: 514,   // EQUAL: only through the glass
  }));
  skSky.position.z = -0.001;
  skSky.renderOrder = 1.2;           // after the glass, before the floor
  sk.add(skSky);
  let skSkyFor = '';
  // Paints the background as the window will see it at the end of the step in.
  const paintSkSky = () => {
    const W = window.innerWidth;
    const H = window.innerHeight;
    const to = landing();
    const px = skSkyArt.width / SW;   // canvas pixels per metre of glass
    const g = skSkyArt.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = PAGE_BG;
    g.fillRect(0, 0, skSkyArt.width, skSkyArt.height);
    // The window's top-left corner on the glass, then one window pixel per `up` metres.
    g.setTransform(to.up * px, 0, 0, to.up * px, (SW / 2 + to.x - (W / 2) * to.up) * px, (SH / 2 - to.y - (H / 2) * to.up) * px);
    pageGlows(g, W, H);
    skSkyTex.needsUpdate = true;
    skSkyFor = `${W}x${H}`;
  };
  // The title sits on a layer over the web and the floor. The reflection is a picture of the
  // whole window, title included, drawn a few times a second.
  const skTitle = titleLayer(sk, 0.74, 0.9);
  const skRT = new WebGLRenderTarget(200, Math.round((200 * SH) / SW));
  reflLayer(sk, blank).map.value = skRT.texture;
  const skPeekNow = () => {
    aimPeek(sk);
    renderer.setRenderTarget(skRT);
    renderer.render(sk, peek);
    renderer.setRenderTarget(null);
  };
  const probe = document.createElement('iframe');
  probe.className = 's-probe';
  probe.setAttribute('aria-hidden', 'true');
  probe.setAttribute('inert', '');
  probe.tabIndex = -1;
  // Where the page puts the web's centre, and how big it draws it, at this window size.
  const pageWeb = () => {
    const W = window.innerWidth;
    const H = window.innerHeight;
    try {
      const svg = probe.contentDocument.querySelector('.web svg');
      const r = svg.getBoundingClientRect();
      const vb = svg.viewBox.baseVal;
      if (vb.width > 0 && r.width > 0) { const sc = r.width / vb.width; return { sc, ex: r.left - vb.x * sc, ey: r.top - vb.y * sc, W, H }; }
    } catch (err) { /* not loaded yet */ }
    return { sc: Math.max(0.66, Math.min(1.15, W / 1800)), ex: W / 2, ey: H * 0.57, W, H };
  };
  const copyWeb = () => {
    const doc = probe.contentDocument;
    const win = probe.contentWindow;
    const nodes = doc ? [...doc.querySelectorAll('.web .node')] : [];
    if (!nodes.length) return;
    const ctx = sheets.map((sh) => {
      const g = sh.c.getContext('2d');
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, sh.c.width, sh.c.height);
      g.setTransform(UP, 0, 0, UP, UX * UP, UY * UP);
      return g;
    });
    doc.querySelectorAll('.web .link').forEach((el) => {
      const d = el.getAttribute('d');
      if (!d || el.style.display === 'none') return;
      const cs = win.getComputedStyle(el);
      const g = ctx[Math.abs(parseFloat(d.slice(1))) < 1 ? 0 : 1];   // links out of the centre go on the near sheet
      g.globalAlpha = parseFloat(cs.strokeOpacity);
      g.strokeStyle = cs.stroke;
      g.lineWidth = parseFloat(cs.strokeWidth);
      g.stroke(new Path2D(d));
      g.globalAlpha = 1;
    });
    nodes.forEach((el) => {
      const at = /translate\(([-\d.e]+)[ ,]+([-\d.e]+)\)/.exec(el.getAttribute('transform') || '');
      if (!at || el.style.display === 'none') return;
      const g = ctx[el.classList.contains('root') || el.classList.contains('l1') ? 0 : 1];
      const x = Number(at[1]);
      const y = Number(at[2]);
      const circle = el.querySelector('circle');
      const text = el.querySelector('text');
      const cc = win.getComputedStyle(circle);
      g.beginPath();
      g.arc(x, y, Number(circle.getAttribute('r')), 0, 7);
      g.fillStyle = cc.fill;
      g.fill();
      g.setLineDash(cc.strokeDasharray === 'none' ? [] : cc.strokeDasharray.split(/[ ,]+/).map(parseFloat));
      g.strokeStyle = cc.stroke;
      g.lineWidth = parseFloat(cc.strokeWidth);
      g.stroke();
      g.setLineDash([]);
      const ct = win.getComputedStyle(text);
      g.font = `${ct.fontStyle} ${ct.fontWeight} ${ct.fontSize} ${ct.fontFamily}`;
      g.textAlign = { middle: 'center', end: 'right' }[text.getAttribute('text-anchor')] || 'left';
      const tx = x + Number(text.getAttribute('dx') || 0);
      const ty = y + Number(text.getAttribute('dy') || 0);
      const label = text.textContent.replace(/\s+/g, ' ');
      g.lineJoin = 'round';
      g.strokeStyle = ct.stroke;
      g.lineWidth = parseFloat(ct.strokeWidth);
      g.strokeText(label, tx, ty);
      g.fillStyle = ct.fill;
      g.fillText(label, tx, ty);
    });
    sheets.forEach((sh) => { sh.tex.needsUpdate = true; sh.mesh.visible = true; });
    paintSkSky();
  };
  probe.addEventListener('load', () => {
    const fonts = probe.contentDocument.fonts;
    (fonts ? fonts.ready : Promise.resolve()).then(() => setTimeout(copyWeb, 300));
  });
  probe.src = 'skills.html';
  document.body.append(probe);
  // The pose that ends the step in: square-on, the glass covering the window, and the web's
  // centre at the same spot and the same size as on the page.
  const landing = () => {
    const w = pageWeb();
    const up = Math.min(
      (SW * 0.96) / (w.W + 2 * Math.abs(w.ex - w.W / 2)),
      (SH * 0.48 - AY) / Math.max(1, w.ey),
      (SH * 0.48 + AY) / Math.max(1, w.H - w.ey),
    );   // metres per screen pixel, on the glass
    return {
      up,
      unit: w.sc * up,
      x: AX - (w.ex - w.W / 2) * up,
      y: AY + (w.ey - w.H / 2) * up,
      d: (up * w.H) / (2 * Math.tan((camera.fov * Math.PI) / 360)),
    };
  };
  const refCam = new Vector3();
  const refLocal = new Vector3();
  const placeSheets = (k, on) => {
    sk.updateMatrixWorld();
    refLocal.copy(refCam);
    sk.worldToLocal(refLocal);
    const unit = Math.exp(Math.log(U_HOME) + (Math.log(leaving && leaving.to ? leaving.to.unit : U_HOME) - Math.log(U_HOME)) * k);
    skFloor.position.set(AX, AY - SK_F * unit, 0);
    skFloor.scale.setScalar(unit);
    skFloorU.on.value = on;
    skFloorU.boost.value = 1.6 - 0.6 * k;   // stronger at rest, the page's own strength once in
    skSky.material.opacity = leaving && leaving.to ? k * on : 0;
    // At rest the two layers of the web float a little, each its own way; stepping in
    // settles them exactly where the page draws them.
    const drift = reduced ? 0 : 1 - k;
    const tt = floorU.time.value;
    sheets.forEach((sh, i) => {
      // Seen from the resting view, each sheet is scaled so both look the same size and line
      // up; any sideways move of the real view then slides them apart.
      const f = (refLocal.z + sh.z) / refLocal.z;
      const fx = Math.sin(tt * 0.37 + i * 2.1) * 0.0035 * drift;
      const fy = Math.cos(tt * 0.29 + i * 1.3) * 0.0025 * drift;
      sh.mesh.position.set(refLocal.x + (AX - refLocal.x) * f + fx, refLocal.y + (AY - refLocal.y) * f + fy, -sh.z);
      sh.mesh.scale.set(UX * 2 * unit * f, UY * 2 * unit * f, 1);
      sh.mesh.material.opacity = on;
    });
  };

  // ---------- The Projects screen is a window onto the Projects floor ----------
  // The same floor, turntable and models as the Projects page stand behind the glass, small,
  // and show only through it. Clicking steps through the glass into that world and ends on
  // exactly the view the Projects page opens with, so the page simply carries on.
  const pj = screens.find((m) => m.userData.portal);
  pj.material.depthWrite = false;
  pj.material.stencilWrite = true;      // the glass marks its pixels with 2...
  pj.material.stencilRef = 2;
  pj.material.stencilFunc = 519;        // ALWAYS
  pj.material.stencilZPass = 7681;      // REPLACE
  pj.renderOrder = 1;
  // The title and the soft fade at the bottom, on a layer over the world behind the glass,
  // and the reflection: the world behind the glass with the title on top.
  const { tex: titleTex, U: titleU } = titleLayer(pj, 0.5, 0.72);
  const reflU = reflLayer(pj, titleTex);

  // Its floor is level with this one, so it reads as the same floor carrying on behind the
  // glass, and the view the page opens with stands just behind the glass, up high: stepping
  // through ends with a rise that shows the whole floor.
  const PS = 0.2;        // metres per unit of the Projects world
  const BEHIND = 0.1;    // how far behind the glass that view stands
  const Y_AXIS = new Vector3(0, 1, 0);
  const portalSun = new DirectionalLight(0xffffff, 0);
  scene.add(portalSun);
  let pw = null;         // the world, once it is built
  let peekRT = null;     // the picture the screen's floor reflection shows
  let sky = null;
  // The sky of that world: the Projects page's own background, drawn on a far sheet that
  // exactly fills the view the page opens with.
  const SKY_D = 45;
  const SKY_OVER = 3.2;
  const skyArt = document.createElement('canvas');
  const skyTex = new CanvasTexture(skyArt);
  skyTex.colorSpace = SRGBColorSpace;
  const drawSky = (W, H) => {
    skyArt.width = 2000;
    skyArt.height = Math.round((2000 * H) / W);
    const g = skyArt.getContext('2d');
    const k = skyArt.width / SKY_OVER / W;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = PAGE_BG;
    g.fillRect(0, 0, skyArt.width, skyArt.height);
    g.setTransform(k, 0, 0, k, (skyArt.width - skyArt.width / SKY_OVER) / 2, (skyArt.height - skyArt.height / SKY_OVER) / 2);
    pageGlows(g, W, H);
    skyTex.needsUpdate = true;
  };
  const aim = new PerspectiveCamera();
  const placePortal = () => {
    if (!pw) return;
    const W = canvas.clientWidth;
    const H = canvas.clientHeight;
    const v = viewFor(W / H);
    const ry = pj.rotation.y;
    const n = new Vector3(Math.sin(ry), 0, Math.cos(ry));
    const E = new Vector3(pj.position.x, 0, pj.position.z).addScaledVector(n, -BEHIND);
    E.y = v.eye.y * PS;
    pw.root.scale.setScalar(PS);
    pw.root.rotation.y = ry;
    pw.root.position.copy(E).sub(v.eye.clone().multiplyScalar(PS).applyAxisAngle(Y_AXIS, ry));
    pw.below.floorY.value = pw.root.position.y;
    pw.below.perUnit.value = 1 / PS;
    portalSun.position.set(2, 5, 4).applyAxisAngle(Y_AXIS, ry);
    // The sky sheet, square to that first view.
    aim.position.copy(v.eye);
    aim.lookAt(v.look);
    sky.position.copy(v.eye);
    sky.quaternion.copy(aim.quaternion);
    const h = 2 * SKY_D * Math.tan((FOV * Math.PI) / 360) * SKY_OVER;
    sky.children[0].scale.set(h * (W / H), h, 1);
    drawSky(W, H);
  };
  makeWorld({ stencil: 2 }).then((w) => {
    sky = new Group();
    const sheet = new Mesh(new PlaneGeometry(1, 1), w.clip(new MeshBasicMaterial({ map: skyTex, toneMapped: false, depthWrite: false })));
    sheet.position.z = -SKY_D;
    sheet.renderOrder = 1.5;
    sky.add(sheet);
    w.root.add(sky);
    w.settle(w.items[0]);
    pw = w;
    // The screen's reflection on the floor shows that world too: a small square-on picture
    // of it, drawn a few times a second.
    peekRT = new WebGLRenderTarget(200, Math.round((200 * SH) / SW));
    reflU.map.value = peekRT.texture;
    placePortal();
    pw.root.visible = !window.matchMedia('(max-width: 700px)').matches;
    scene.add(pw.root);
  }).catch(() => {});

  // ---------- Arm ----------
  const base = './assets/arm/';
  const [gltf, joints] = await Promise.all([
    new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`${base}so101.glb`),
    fetch(`${base}so101-joints.json`).then((r) => r.json()),
  ]);
  const mats = {
    printed: new MeshStandardMaterial({ color: 0xd4dae6, roughness: 0.6, metalness: 0.05 }),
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

  // The arm rides a rail along the floor, so it can reach every screen.
  const RAIL_Z = 0.3;
  const HOME_X = 0.42;
  const SCALE = 1.2;
  const mount = new Group();
  mount.rotation.y = -Math.PI;     // zero pose reaches to the left
  mount.position.set(HOME_X, 0.012, RAIL_Z);
  mount.scale.setScalar(SCALE);
  mount.add(robot);
  scene.add(mount);
  const metal = new MeshStandardMaterial({ color: 0x14161b, roughness: 0.4, metalness: 0.6 });
  const railMat = new MeshStandardMaterial({ color: 0x8e9bb8, roughness: 0.45, metalness: 0.5 });
  [-0.035, 0.035].forEach((dz) => {
    const bar = new Mesh(new BoxGeometry(1.25, 0.005, 0.006), railMat);
    bar.position.set(0.12, 0.0025, RAIL_Z + dz + 0.02);
    scene.add(bar);
  });
  const sled = new Mesh(new BoxGeometry(0.17, 0.008, 0.15), railMat);
  scene.add(sled);

  const tip = linkOf('gripper_frame_link');
  const wrist = J.wrist_flex.turn;
  const set = (name, q) => {
    const j = J[name];
    j.q = Math.min(j.upper, Math.max(j.lower, q));
    j.turn.rotation.z = j.q;
  };
  // Starts folded up; the entrance unfolds it.
  set('shoulder_lift', -1.6);
  set('elbow_flex', 1.6);
  set('wrist_flex', 1.0);
  set('gripper', 0.2);
  scene.updateMatrixWorld(true);
  const toolLen = tip.getWorldPosition(new Vector3()).distanceTo(wrist.getWorldPosition(new Vector3()));

  // Inverse kinematics. Every frame starts from a closed-form answer for the arm's side
  // view (two links reaching to a wrist held straight above the target, elbow up), then a
  // few least-squares steps remove what that leaves out (the fingertip sits off-centre).
  // The pose depends only on where the target is, never on earlier poses, so it cannot
  // drift or fold over however long the arm keeps working.
  const ROLL_SIGN = 1;
  const CHAIN = ['shoulder_pan', 'shoulder_lift', 'elbow_flex', 'wrist_flex'];
  const DIRW = 0.05;   // how much pointing down counts, next to position (metres per unit)
  const TURN = 3.2;    // fastest a joint may turn, radians per second
  const ep = new Vector3();
  const jp = new Vector3();
  const dir = new Vector3();
  const f0 = new Float64Array(6);
  const f1 = new Float64Array(6);
  const jac = CHAIN.map(() => new Float64Array(6));
  const res = new Float64Array(6);
  const was = new Float64Array(4);
  const wrap = (x) => Math.atan2(Math.sin(x), Math.cos(x));
  const measure = (out) => {
    tip.getWorldPosition(ep);
    wrist.getWorldPosition(jp);
    dir.subVectors(ep, jp).normalize();
    out[0] = ep.x; out[1] = ep.y; out[2] = ep.z;
    out[3] = dir.x * DIRW; out[4] = dir.y * DIRW; out[5] = dir.z * DIRW;
  };
  // The wrist counter-turns the base rotation, so the jaws stay square to the cube.
  const setArm = (name, q) => {
    set(name, q);
    if (name === 'shoulder_pan') set('wrist_roll', ROLL_SIGN * J.shoulder_pan.q);
  };

  // Measure the arm's side-view geometry from the model itself, once, at the zero pose.
  const geo = (() => {
    CHAIN.forEach((n) => setArm(n, 0));
    const P = new Vector3();
    const u = new Vector3();
    const v = new Vector3();
    const pos = (o) => o.getWorldPosition(new Vector3());
    const side = (o) => { v.copy(pos(o)).sub(P); return [v.x * u.x + v.z * u.z, v.y]; };
    const ang = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]);
    const bearing = () => { v.copy(pos(wrist)).sub(pos(J.shoulder_pan.turn)); return Math.atan2(v.z, v.x); };
    const read = () => {
      const S = side(J.shoulder_lift.turn);
      const E = side(J.elbow_flex.turn);
      const W = side(wrist);
      const T = side(tip);
      return { S, E, W, T, a1: ang(S, E), a2: ang(E, W), a3: ang(W, T) };
    };
    P.copy(pos(J.shoulder_pan.turn));
    u.copy(pos(wrist)).sub(P).setY(0).normalize();
    const z = read();
    const b0 = bearing();
    const d = 0.1;
    setArm('shoulder_pan', d); const sp = Math.sign(wrap(bearing() - b0)); setArm('shoulder_pan', 0);
    setArm('shoulder_lift', d); const s1 = Math.sign(wrap(read().a1 - z.a1)); setArm('shoulder_lift', 0);
    setArm('elbow_flex', d); const s2 = Math.sign(wrap(read().a2 - z.a2)); setArm('elbow_flex', 0);
    setArm('wrist_flex', d); const s3 = Math.sign(wrap(read().a3 - z.a3)); setArm('wrist_flex', 0);
    return {
      b0, sp, s1, s2, s3,
      sr: z.S[0], sy: z.S[1],
      L1: Math.hypot(z.E[0] - z.S[0], z.E[1] - z.S[1]),
      L2: Math.hypot(z.W[0] - z.E[0], z.W[1] - z.E[1]),
      L3: Math.hypot(z.T[0] - z.W[0], z.T[1] - z.W[1]),
      a1: z.a1, a21: z.a2 - z.a1, a32: z.a3 - z.a2,
    };
  })();
  // Back to the folded start pose; the entrance unfolds it.
  set('shoulder_lift', -1.6);
  set('elbow_flex', 1.6);
  set('wrist_flex', 1.0);
  const seed = (target) => {
    J.shoulder_pan.turn.getWorldPosition(jp);
    const dx = target.x - jp.x;
    const dz = target.z - jp.z;
    const wr = Math.hypot(dx, dz) - geo.sr;
    const wy = target.y + geo.L3 - jp.y - geo.sy;
    const far = Math.hypot(wr, wy);
    const D = Math.min(far, (geo.L1 + geo.L2) * 0.999);
    const phi = Math.atan2(wy, wr);
    const alpha = Math.acos(Math.max(-1, Math.min(1, (geo.L1 ** 2 + D ** 2 - geo.L2 ** 2) / (2 * geo.L1 * D))));
    const a1 = phi + alpha;
    const a2 = Math.atan2(D * Math.sin(phi) - geo.L1 * Math.sin(a1), D * Math.cos(phi) - geo.L1 * Math.cos(a1));
    setArm('shoulder_pan', geo.sp * wrap(Math.atan2(dz, dx) - geo.b0));
    setArm('shoulder_lift', geo.s1 * wrap(a1 - geo.a1));
    setArm('elbow_flex', geo.s2 * wrap(a2 - a1 - geo.a21));
    setArm('wrist_flex', geo.s3 * wrap(-Math.PI / 2 - a2 - geo.a32));
  };
  const refine = (target, steps) => {
    const n = CHAIN.length;
    for (let it = 0; it < steps; it += 1) {
      measure(f0);
      res[0] = target.x - f0[0]; res[1] = target.y - f0[1]; res[2] = target.z - f0[2];
      res[3] = -f0[3]; res[4] = -DIRW - f0[4]; res[5] = -f0[5];
      for (let k = 0; k < n; k += 1) {
        const q0 = J[CHAIN[k]].q;
        const h = q0 + 1e-3 > J[CHAIN[k]].upper ? -1e-3 : 1e-3;
        setArm(CHAIN[k], q0 + h);
        measure(f1);
        for (let r = 0; r < 6; r += 1) jac[k][r] = (f1[r] - f0[r]) / h;
        setArm(CHAIN[k], q0);
      }
      // Solve (JtJ + damping) dq = Jt r.
      const A = [];
      for (let i = 0; i < n; i += 1) {
        const row = new Float64Array(n + 1);
        for (let j = 0; j < n; j += 1) {
          let sum = 0;
          for (let r = 0; r < 6; r += 1) sum += jac[i][r] * jac[j][r];
          row[j] = sum;
        }
        row[i] += 1e-6;
        for (let r = 0; r < 6; r += 1) row[n] += jac[i][r] * res[r];
        A.push(row);
      }
      for (let i = 0; i < n; i += 1) {
        let piv = i;
        for (let j = i + 1; j < n; j += 1) if (Math.abs(A[j][i]) > Math.abs(A[piv][i])) piv = j;
        [A[i], A[piv]] = [A[piv], A[i]];
        for (let j = i + 1; j < n; j += 1) {
          const f = A[j][i] / A[i][i];
          for (let c = i; c <= n; c += 1) A[j][c] -= f * A[i][c];
        }
      }
      const dq = new Float64Array(n);
      for (let i = n - 1; i >= 0; i -= 1) {
        let sum = A[i][n];
        for (let j = i + 1; j < n; j += 1) sum -= A[i][j] * dq[j];
        dq[i] = sum / A[i][i];
      }
      for (let k = 0; k < n; k += 1) setArm(CHAIN[k], J[CHAIN[k]].q + Math.max(-0.1, Math.min(0.1, dq[k])));
    }
  };
  const solve = (target, dt) => {
    CHAIN.forEach((n, k) => { was[k] = J[n].q; });
    seed(target);
    refine(target, 3);
    // The joints ease toward the solved pose and never turn faster than TURN, so the arm
    // swings into a new pose instead of snapping.
    const most = TURN * dt;
    const follow = 1 - Math.exp(-dt * 20);
    CHAIN.forEach((n, k) => setArm(n, was[k] + Math.max(-most, Math.min(most, (J[n].q - was[k]) * follow))));
  };

  // ---------- The task ----------
  // A block the gripper can actually close on: narrow enough for the jaws, tall enough
  // that it is held by its upper half with the fingertips clear of the floor.
  const BW = 0.032;
  const BH = 0.06;
  const DROP = 0.018;  // how far the block's middle hangs below the grip point
  const cube = new Mesh(new BoxGeometry(BW, BH, BW), new MeshStandardMaterial({ color: 0xd6263c, roughness: 0.35, metalness: 0.05, emissive: 0x3a0610 }));
  scene.add(cube);

  // Places the cube can sit: one in front of each screen.
  // `base` is where the arm parks on the rail to reach it.
  const marker = (p, color) => {
    const m = new Mesh(new PlaneGeometry(0.075, 0.075), new MeshBasicMaterial({ color, transparent: true, opacity: 0.14, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    m.position.set(p.x, 0.0006, p.z);
    scene.add(m);
    return m;
  };
  const REACH = 0.23;          // how far to the left of its base the arm works
  const PAD_Z = RAIL_Z - 0.16;
  const pads = SCREENS.map((s) => {
    const p = new Vector3(s.x * 0.64, 0, PAD_Z);
    return { p, base: p.x + REACH, mark: marker(p, new Color(s.tint)) };
  });
  let cubeAt = pads[1];
  cube.position.copy(cubeAt.p).y = BH / 2;

  // Reflections in the floor, like the screens': a mirrored copy of the arm and the block that
  // fades the further it reaches below the floor. Each copy is drawn solid and blended toward
  // the background in its own shader, so the arm's inner parts never show through its shell.
  const reflMats = new Map();
  const reflOf = (m) => {
    if (!reflMats.has(m)) {
      const r = m.clone();
      r.onBeforeCompile = (sh) => {
        sh.vertexShader = sh.vertexShader
          .replace('#include <common>', '#include <common>\nvarying float vDeep;')
          .replace('#include <project_vertex>', '#include <project_vertex>\nvDeep = -(modelMatrix * vec4(transformed, 1.0)).y;');
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <common>', '#include <common>\nvarying float vDeep;')
          // The background colour, as the canvas shows it (see setClearColor).
          .replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.rgb = mix(vec3(0.890, 0.918, 0.973), gl_FragColor.rgb, 0.35 * pow(clamp(1.0 - vDeep / 0.32, 0.0, 1.0), 2.0));');
      };
      reflMats.set(m, r);
    }
    return reflMats.get(m);
  };
  const below = new Group();
  below.scale.y = -1;
  scene.add(below);
  const mountR = mount.clone();
  mountR.traverse((o) => { if (o.isMesh) o.material = reflOf(o.material); });
  below.add(mountR);
  // The copy's joints, matched to the arm's by their place in the tree.
  const armNodes = [];
  mount.traverse((o) => armNodes.push(o));
  const reflNodes = [];
  mountR.traverse((o) => reflNodes.push(o));
  const moving = [mount, ...Object.values(J).map((j) => j.turn)].map((o) => [o, reflNodes[armNodes.indexOf(o)]]);
  // The block, the rail and the sled the arm rides on.
  const copies = [cube, sled, ...scene.children.filter((o) => o.isMesh && o.material === railMat && o !== sled)].map((o) => {
    const r = new Mesh(o.geometry, reflOf(o.material));
    below.add(r);
    return [o, r];
  });
  const syncRefl = () => {
    moving.forEach(([a, r]) => { r.position.copy(a.position); r.quaternion.copy(a.quaternion); });
    copies.forEach(([a, r]) => { r.position.copy(a.position); });
  };

  // Where a held cube sits between the jaws, in the gripper's own frame, and the tip
  // height that puts that point at the middle of a cube resting on the floor.
  const palm = linkOf('gripper_link');
  const grip = new Group();
  palm.add(grip);
  grip.position.copy(palm.worldToLocal(tip.getWorldPosition(new Vector3())));
  grip.position.x += GX;
  const gripPos = new Vector3();
  const GRASP = BH / 2 + DROP - GZ * SCALE;
  const HOVER = 0.115;
  const tipPos = new Vector3();
  const target = tip.getWorldPosition(new Vector3());
  const goal = new Vector3();
  const held = new Vector3();
  let goalFn = null;
  let baseGoal = HOME_X;
  let jaw = 0.2;
  let jawGoal = 1.0;
  let holding = false;
  let queue = [];
  let wait = 0;
  let stuck = 0;
  let baseVel = 0;
  const reach = new Vector3();
  const reachVel = new Vector3();
  const rel = new Vector3(target.x - mount.position.x, target.y, target.z);
  let wantPad = null;   // the pad of the screen being hovered
  let lastHot = -1e9;

  // The fingertip frame sits on the fixed jaw. `grip` marks the middle of the gap between
  // the jaws, and the tip aims off to the side by that much so the block ends up there.
  // The working point is fixed relative to the sled, so the arm keeps one pose while the
  // sled slides and only moves up and down at each stop.
  const over = (h) => () => {
    grip.getWorldPosition(gripPos).sub(tip.getWorldPosition(tipPos));
    goal.set(mount.position.x - REACH - gripPos.x, h, PAD_Z - gripPos.z);
  };
  // One job: fetch the cube from where it is and set it down at `dst`. The arm ends
  // hovering over the cube, which is where the next job starts, so there is no reset.
  const carry = (dst) => {
    const src = cubeAt;
    return [
      { go: () => { baseGoal = src.base; goalFn = over(HOVER); jawGoal = 1.0; } },
      { go: () => { goalFn = over(GRASP); } },
      { go: () => { jawGoal = JC; wait = 0.4; } },
      { go: () => { holding = true; palm.worldToLocal(held.copy(cube.position)); goalFn = over(HOVER); } },
      { go: () => { baseGoal = dst.base; } },
      { go: () => { goalFn = over(GRASP); } },
      { go: () => { holding = false; cube.position.set(dst.p.x, BH / 2, dst.p.z); cubeAt = dst; jawGoal = 1.0; wait = 0.35; } },
      { go: () => { goalFn = over(HOVER); } },
    ];
  };
  // Left alone, the arm takes the cube from screen to screen: Skills, Work, Skills, Life.
  const ROUND = [0, 1, 2, 1];
  let round = 0;
  let restAt = 0;
  const plan = (now) => {
    if (wantPad) return wantPad !== cubeAt ? carry(wantPad) : [];
    if (now - lastHot < 3000 || now - restAt < 1500) return [];
    const next = pads[ROUND[round % ROUND.length]];
    round += 1;
    return next !== cubeAt ? carry(next) : [];
  };
  goalFn = over(HOVER);

  const task = (dt, now) => {
    const quick = wantPad ? 1.35 : 1;
    // Slide along the rail.
    // The sled and the fingertip target both move like damped springs: they ease away
    // from rest and ease into the stop, with no sudden changes of speed.
    const wb = 4.4 * quick;
    baseVel += (wb * wb * (baseGoal - mount.position.x) - 2 * wb * baseVel) * dt;
    mount.position.x += baseVel * dt;
    sled.position.set(mount.position.x + 0.02, 0.008, RAIL_Z + 0.02);

    // The target is kept relative to the sled, so sliding along the rail carries the arm
    // with it instead of dragging the fingertip behind.
    goalFn();
    const wt = 8.4 * quick;
    reach.set(goal.x - mount.position.x, goal.y, goal.z);
    reachVel.x += (wt * wt * (reach.x - rel.x) - 2 * wt * reachVel.x) * dt;
    reachVel.y += (wt * wt * (reach.y - rel.y) - 2 * wt * reachVel.y) * dt;
    reachVel.z += (wt * wt * (reach.z - rel.z) - 2 * wt * reachVel.z) * dt;
    rel.addScaledVector(reachVel, dt);
    target.set(rel.x + mount.position.x, rel.y, rel.z);
    jaw += (jawGoal - jaw) * (1 - Math.exp(-dt * 9));
    set('gripper', jaw);
    solve(target, dt);
    if (holding) palm.localToWorld(cube.position.copy(held));

    wait -= dt;
    // A step counts as reached only when the real fingertip is there, not just the target
    // it is chasing. If it cannot get there, move on after a few seconds rather than stall.
    stuck += dt;
    const off = tip.getWorldPosition(tipPos).distanceTo(goal);
    const arrived = (off < 0.005 || stuck > 4) && Math.abs(baseGoal - mount.position.x) < 0.0015;
    if (arrived && wait <= 0) {
      stuck = 0;
      if (!queue.length) queue = plan(now);
      const step = queue.shift();
      if (step) {
        step.go();
        if (!queue.length) restAt = now;
      }
    }
  };

  // ---------- The tracking camera ----------
  const EYE = new Vector3(-0.2, 0.575, 0.0);
  const rig = new Group();
  rig.position.copy(EYE);
  const pole = new Mesh(new CylinderGeometry(0.005, 0.005, 0.6), railMat);
  pole.position.y = 0.33;
  const yoke = new Mesh(new BoxGeometry(0.03, 0.03, 0.03), railMat);
  yoke.position.y = 0.03;
  const head = new Group();
  const body = new Mesh(new BoxGeometry(0.05, 0.04, 0.062), new MeshStandardMaterial({ color: 0xd4dae6, roughness: 0.6, metalness: 0.05 }));
  const lens = new Mesh(new CylinderGeometry(0.016, 0.018, 0.026, 24), metal);
  lens.rotation.x = Math.PI / 2;
  lens.position.z = 0.043;
  const glass = new Mesh(new CylinderGeometry(0.012, 0.012, 0.002, 24), new MeshStandardMaterial({ color: 0x0a1020, roughness: 0.1, metalness: 0.9, emissive: 0x1b3d99, emissiveIntensity: 0.8 }));
  glass.rotation.x = Math.PI / 2;
  glass.position.z = 0.0565;
  const led = new Mesh(new BoxGeometry(0.004, 0.004, 0.002), new MeshBasicMaterial({ color: 0xff3b4e }));
  led.position.set(0.017, 0.012, 0.032);
  head.add(body, lens, glass, led);
  rig.add(pole, yoke, head);
  scene.add(rig);

  const sightGeo = new BufferGeometry();
  sightGeo.setAttribute('position', new BufferAttribute(new Float32Array(6), 3));
  const sight = new Line(sightGeo, new LineBasicMaterial({ color: 0x2f6bea, transparent: true, opacity: 0, depthWrite: false }));
  sight.frustumCulled = false;
  scene.add(sight);

  const FW = 0.25;
  const FH = FW * 9 / 16;
  const feedTarget = new WebGLRenderTarget(480, 270);
  const eye = new PerspectiveCamera(34, 16 / 9, 0.02, 10);
  eye.position.copy(EYE);
  const feedU = { map: { value: feedTarget.texture }, on: { value: reduced ? 1 : 0 }, size: { value: new Vector2(FW, FH) } };
  const feed = new Mesh(new PlaneGeometry(FW, FH), new ShaderMaterial({ vertexShader: basicVert, fragmentShader: feedFrag, transparent: true, uniforms: feedU }));
  feed.position.set(0.36, EYE.y + 0.012, EYE.z - 0.12);
  feed.rotation.y = -0.24;
  scene.add(feed);
  const watched = tip.getWorldPosition(new Vector3());
  const lensPos = new Vector3();

  // ---------- View: frames the three screens, and drifts with the pointer ----------
  const look = new Vector3();
  const home = new Vector3();
  // On a phone the scene is a band at the top showing only the arm at work; the three
  // sections are plain cards under it (see .s-cards in the HTML).
  const compactQ = window.matchMedia('(max-width: 700px)');
  let compact = false;
  const resize = () => {
    compact = compactQ.matches;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    if (compact) {
      home.set(0.3, 0.3, 1.32);
      look.set(0.27, 0.13, RAIL_Z);
    } else {
      // Narrow windows step back so all three screens stay in view.
      const fit = Math.max(1, 1.75 / camera.aspect);
      home.set(0, 0.36 + (fit - 1) * 0.12, 1.25 * fit);
      look.set(0, 0.27, -0.1);
    }
    screens.forEach((m) => { m.visible = !compact; m.userData.refl.visible = !compact; });
    if (pw) { pw.root.visible = !compact; placePortal(); }
    pads.forEach((p) => { p.mark.visible = !compact; });
    rig.visible = !compact;
    feed.visible = !compact;
    sight.visible = !compact;
    camera.updateProjectionMatrix();
  };
  resize();
  window.addEventListener('resize', resize);

  const mouse = new Vector2();
  const eased = new Vector2();
  const ray = new Raycaster();
  let hot = null;
  let hotSince = 0;
  let moved = false;
  const pick = (e) => {
    mouse.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
    moved = e.pointerType !== 'touch';
  };
  const overUi = (e) => e.target.closest && e.target.closest('a, button');
  window.addEventListener('pointermove', pick, { passive: true });
  window.addEventListener('pointerdown', pick, { passive: true });

  // Clicking a screen pushes the view into it, then opens the page.
  let leaving = null;
  const camFrom = new Vector3();
  const camTo = new Vector3();
  const lookNow = new Vector3();
  const lookFrom = new Vector3();
  const lookTo = new Vector3();
  const LEAVE = 1.05;   // seconds to step into a screen
  // Stepping through the Projects screen: up to the glass square-on, through it, then on to
  // the view the Projects page opens with. Two curves that meet at the glass at the same
  // speed, so the move never jolts.
  const LEAVE_P = 2.1;
  const bez = (out, a, b, c, d, w) => {
    const m = 1 - w;
    return out.set(0, 0, 0).addScaledVector(a, m * m * m).addScaledVector(b, 3 * m * m * w).addScaledVector(c, 3 * m * w * w).addScaledVector(d, w * w * w);
  };
  const through = () => {
    const W = canvas.clientWidth;
    const H = canvas.clientHeight;
    const v = viewFor(W / H);
    pw.root.updateMatrixWorld();
    const E = pw.root.localToWorld(v.eye.clone());
    const L = pw.root.localToWorld(v.look.clone());
    const G = pj.getWorldPosition(new Vector3());
    const n = new Vector3(Math.sin(pj.rotation.y), 0, Math.cos(pj.rotation.y));
    const to = L.clone().sub(E).normalize();
    const near = G.clone().addScaledVector(n, 0.3);
    return {
      E, G, n, to,
      a: [camera.position.clone(), camera.position.clone().lerp(near, 0.5), near, G],
      b: [G, G.clone().addScaledVector(n, -0.3), E.clone().addScaledVector(to, -0.35 * E.distanceTo(G)), E],
      from: lookNow.clone().sub(camera.position).normalize(),
      crossed: false,
    };
  };
  // Once through the glass only that world is left, lit as the Projects page lights it.
  const homeParts = () => scene.children.filter((o) => !o.isLight && (!pw || o !== pw.root));
  const light = (k) => {
    hemi.intensity = 1.1 + (1.0 - 1.1) * k;
    key.intensity = 2.0 * (1 - k);
    rimA.intensity = 1.1 * (1 - k);
    rimB.intensity = 1.0 * (1 - k);
    portalSun.intensity = 2.2 * k;
    scene.environmentIntensity = 0.45 + (1 - 0.45) * k;
    renderer.toneMappingExposure = 1 + (0.95 - 1) * k;
  };
  const crossOver = (on) => {
    homeParts().forEach((o) => { if (on) { o.userData.wasVisible = o.visible; o.visible = false; } else if ('wasVisible' in o.userData) o.visible = o.userData.wasVisible; });
    pw.mats.forEach((mt) => { mt.stencilFunc = on ? 519 : 514; });
  };
  // Draws the world behind the Projects glass, seen square-on, for the floor reflection.
  const peekNow = () => {
    aimPeek(pj);
    crossOver(true);
    pw.items.forEach((it) => { it.mirror.visible = false; });
    renderer.setRenderTarget(peekRT);
    renderer.render(scene, peek);
    renderer.setRenderTarget(null);
    pw.items.forEach((it) => { it.mirror.visible = true; });
    crossOver(false);
  };
  const comeBack = () => {
    crossOver(false);
    light(0);
    camera.fov = 32;
    camera.updateProjectionMatrix();
    titleU.show.value = 1;
  };
  const inOut = (x) => { const k = Math.min(1, Math.max(0, x)); return k < 0.5 ? 4 * k * k * k : 1 - ((-2 * k + 2) ** 3) / 2; };
  window.addEventListener('click', (e) => {
    if (overUi(e) || leaving || compact) return;
    mouse.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
    ray.setFromCamera(mouse, camera);
    const hit = ray.intersectObjects(screens, false)[0];
    if (!hit) return;
    const m = hit.object;
    if (reduced) { location.href = m.userData.href; return; }
    if (m === sk && skSkyFor !== `${window.innerWidth}x${window.innerHeight}`) paintSkSky();
    leaving = { m, t: 0, gone: false, to: m === sk ? landing() : null, portal: m === pj && pw && window.innerWidth > 980 ? through() : null };
    camFrom.copy(camera.position);
    lookFrom.copy(lookNow);
    document.body.classList.add('scene-leave');
    // The next page picks this up and carries the motion on.
    try { sessionStorage.setItem('from-home', '1'); } catch (err) { /* private mode */ }
  });
  window.addEventListener('pageshow', (e) => {
    if (e.persisted) {
      if (leaving && leaving.portal) comeBack();
      leaving = null;
      skTitle.U.show.value = 1;
      document.body.classList.remove('scene-leave');
    }
  });

  // A small "Open" tag at the corner of the screen under the pointer.
  const hint = document.createElement('span');
  hint.className = 's-hint';
  hint.textContent = 'Open ↗';
  hint.setAttribute('aria-hidden', 'true');
  document.body.append(hint);
  const corner = new Vector3();

  const t0 = performance.now();
  let prev = t0;
  let tick = 0;
  const frame = (now) => {
    const dt = Math.min(0.05, (now - prev) / 1000);
    prev = now;
    if (!document.hidden) {
      tick += 1;
      const t = (now - t0) / 1000;
      // Entrance: the grid draws out, the screens switch on one by one, the arm unfolds.
      const intro = reduced ? 1 : ease(t / 2.2);
      floorU.reveal.value = reduced ? 9 : 0.3 + ease(t / 2.6) * 7;
      floorU.time.value = reduced ? 0 : t;
      haze.material.uniforms.on.value = intro;
      dots.material.opacity = 0.4 * intro;

      eased.lerp(mouse, 1 - Math.exp(-dt * 3.5));
      camera.position.set(home.x + eased.x * 0.2, home.y + eased.y * 0.07, home.z - Math.abs(eased.x) * 0.03 + (1 - intro) * 0.4);
      lookNow.set(look.x + eased.x * 0.03, look.y + eased.y * 0.015, look.z);
      let k = 0;
      refCam.set(home.x, home.y, home.z + (1 - intro) * 0.4);
      if (leaving && leaving.portal) {
        const P = leaving.portal;
        leaving.t += dt;
        const u = inOut(leaving.t / LEAVE_P);
        if (u < 0.5) bez(camera.position, ...P.a, u * 2);
        else bez(camera.position, ...P.b, u * 2 - 1);
        // Face the glass square-on before reaching it, then tip down to the floor beyond.
        const dir = u < 0.5
          ? P.from.clone().lerp(P.n.clone().negate(), ease(u / 0.42))
          : P.n.clone().negate().lerp(P.to, inOut((u - 0.5) * 2));
        lookNow.copy(camera.position).add(dir.normalize());
        camera.fov = 32 + (FOV - 32) * inOut((u - 0.4) / 0.25);
        camera.updateProjectionMatrix();
        titleU.show.value = 1 - Math.min(1, u / 0.35);
        const d = camera.position.clone().sub(P.G).dot(P.n);
        light(Math.min(1, Math.max(0, (0.3 - d) / 0.24)));
        if (!P.crossed && d < 0.06) { P.crossed = true; crossOver(true); }
        if (leaving.t >= LEAVE_P + 0.05 && !leaving.gone) leaving.snap = true;
      } else if (leaving) {
        // Step into the screen: end square-on with the screen filling the window.
        leaving.t += dt;
        k = inOut(leaving.t / LEAVE);
        const m = leaving.m;
        if (leaving.to) {
          const to = leaving.to;
          lookTo.set(to.x, to.y, 0);
          camTo.set(to.x, to.y, to.d);
          m.updateMatrixWorld();
          m.localToWorld(lookTo);
          m.localToWorld(camTo);
          skTitle.U.show.value = 1 - k;
        } else {
          const half = Math.tan((camera.fov * Math.PI) / 360);
          const d = (SW / (2 * half * Math.max(camera.aspect, SW / SH))) * 0.96;
          lookTo.copy(m.position);
          camTo.set(Math.sin(m.rotation.y), 0, Math.cos(m.rotation.y)).multiplyScalar(d).add(lookTo);
        }
        camera.position.lerpVectors(camFrom, camTo, k);
        lookNow.lerpVectors(lookFrom, lookTo, k);
        if (leaving.to) refCam.lerp(camTo, k);
        if (leaving.t >= LEAVE + 0.05 && !leaving.gone) {
          leaving.gone = true;
          // The Skills page carries the floor's clock on, so its floor starts where this one is.
          if (m === sk) try { sessionStorage.setItem('skills-floor', JSON.stringify({ t: floorU.time.value })); } catch (err) { /* private mode */ }
          location.href = m.userData.href;
        }
      }
      camera.lookAt(lookNow);
      camera.updateMatrixWorld();

      if (moved && !compact && !leaving) {
        ray.setFromCamera(mouse, camera);
        const hit = ray.intersectObjects(screens, false)[0];
        const was = hot;
        hot = hit ? hit.object : null;
        if (hot !== was) hotSince = now;
        document.body.style.cursor = hot ? 'pointer' : '';
      }
      if (hot && !leaving) {
        corner.set(SW / 2, SH / 2, 0);
        hot.localToWorld(corner).project(camera);
        hint.style.transform = `translate(${((corner.x + 1) / 2) * window.innerWidth}px, ${((1 - corner.y) / 2) * window.innerHeight}px) translate(-100%, 0)`;
      }
      hint.classList.toggle('on', Boolean(hot) && !leaving);
      // Hovering a screen for a moment asks the arm to bring the cube to it.
      if (hot) {
        lastHot = now;
        if (now - hotSince > 220) wantPad = pads[hot.userData.i];
      } else {
        wantPad = null;
      }

      screens.forEach((m) => {
        const u = m.userData;
        // While stepping in, the screen settles at its true brightness.
        u.hover += ((leaving && leaving.m === m ? 0.455 : m === hot ? 1 : 0) - u.hover) * (1 - Math.exp(-dt * 9));
        const on = reduced ? 1 : ease((t - 0.5 - u.i * 0.28) / 0.6);
        // A flicker as each one switches on.
        u.uniforms.on.value = on * (on < 1 && on > 0 && Math.sin(t * 70 + u.i) > 0.6 ? 0.55 : 1);
        u.uniforms.hover.value = u.hover;
        const bob = reduced ? 0 : Math.sin(t * 0.9 + u.i * 2.1) * 0.006;
        m.position.y = SH / 2 + FLOAT + bob + u.hover * 0.012;
        u.refl.position.set(m.position.x, -m.position.y, m.position.z);
        floorU.glowAmt.value[u.i] = on * (1 + u.hover * 1.6);
        pads[u.i].mark.material.opacity = (0.1 + u.hover * 0.32) * on;
        if (m === sk) placeSheets(k, u.uniforms.on.value);
      });

      if (!reduced) {
        if (t > 1.1) task(dt, now);
        const p = dotGeo.attributes.position;
        for (let i = 0; i < DOTS; i += 1) {
          let y = p.getY(i) + dotSpeed[i] * dt;
          if (y > 1.1) y = 0;
          p.setY(i, y);
        }
        p.needsUpdate = true;
      }

      // The overhead camera keeps the gripper in the middle of its picture.
      watched.lerp(tip.getWorldPosition(tipPos), 1 - Math.exp(-dt * 5));
      head.lookAt(watched);
      eye.lookAt(watched);
      glass.getWorldPosition(lensPos);
      const sp = sightGeo.attributes.position;
      sp.setXYZ(0, lensPos.x, lensPos.y, lensPos.z);
      sp.setXYZ(1, watched.x, watched.y, watched.z);
      sp.needsUpdate = true;
      const camOn = reduced ? 1 : ease((t - 1.5) / 0.7);
      sight.material.opacity = 0.22 * camOn;
      feedU.on.value = camOn;
      if (!compact && (tick % 2 === 0 || reduced) && !leaving) {
        if (pw) pw.root.visible = false;
        rig.visible = false; feed.visible = false; sight.visible = false; below.visible = false;
        sheets.forEach((sh) => { sh.mesh.material.visible = false; });
        skFloorMesh.material.visible = false;
        renderer.setRenderTarget(feedTarget);
        renderer.render(scene, eye);
        renderer.setRenderTarget(null);
        rig.visible = true; feed.visible = true; sight.visible = true; below.visible = true;
        sheets.forEach((sh) => { sh.mesh.material.visible = true; });
        skFloorMesh.material.visible = true;
        if (pw) pw.root.visible = true;
      }
      // The Projects world: its clock runs, and the model on the turntable turns.
      if (pw) {
        pw.time.value = reduced ? 0 : t;
        const arm = pw.items[0];
        if (!reduced) arm.turn += dt * 0.35;
        pw.pose(arm);
        pw.ped.rotation.z = arm.turn;
      }
      // The first frame with the Projects world draws all of it, even what is out of view,
      // so nothing new has to be sent to the graphics card halfway through stepping in.
      const warm = [];
      if (pw && pw.root.visible && !leaving && (!pw.warm || tick % 8 === 1)) peekNow();
      if (!compact && (tick % 4 === 3 || tick < 3)) skPeekNow();
      if (pw && !pw.warm) {
        pw.warm = true;
        pw.root.traverse((o) => { if (o.frustumCulled) { warm.push(o); o.frustumCulled = false; } });
      }
      syncRefl();
      renderer.render(scene, camera);
      warm.forEach((o) => { o.frustumCulled = true; });
      if (leaving && leaving.snap && !leaving.gone) {
        // Hand the last frame, the clock and the arm's angle to the Projects page, which
        // shows that frame until its own stage is drawing the same view, then carries on.
        leaving.gone = true;
        try {
          // At the screen's full resolution, so the picture is as sharp as the page after it.
          const c = document.createElement('canvas');
          c.width = renderer.domElement.width;
          c.height = renderer.domElement.height;
          c.getContext('2d').drawImage(renderer.domElement, 0, 0);
          sessionStorage.setItem('portal-shot', c.toDataURL('image/jpeg', 0.84));
          sessionStorage.setItem('portal', JSON.stringify({ t: pw.time.value, turn: pw.items[0].turn }));
        } catch (err) { /* private mode: the page still opens, without the hand-over */ }
        location.href = leaving.m.userData.href;
      }
    }
    requestAnimationFrame(frame);
  };
  if (reduced) {
    set('shoulder_lift', -0.6); set('elbow_flex', 0.7); set('wrist_flex', 1.2);
    sled.position.set(mount.position.x + 0.02, 0.008, RAIL_Z + 0.02);
  }
  requestAnimationFrame(frame);
  document.body.classList.add('scene-ready');
}

// Plain cards for the three sections: shown on phones, and wherever WebGL is missing.
function cards() {
  const wrap = document.querySelector('.s-cards');
  if (!wrap || getComputedStyle(wrap).display === 'none' || wrap.dataset.on) return;
  wrap.dataset.on = '1';
  wrap.querySelectorAll('video[data-src]').forEach((v) => {
    if (reduced) return;
    v.src = v.dataset.src;
    v.play().catch(() => {});
  });
  const c = wrap.querySelector('canvas');
  if (!c) return;
  c.width = AW;
  c.height = AH;
  const g = c.getContext('2d');
  // A still sketch of the web: the centre and its six areas.
  g.fillStyle = PAPER;
  g.fillRect(0, 0, AW, AH);
  const cx = AW / 2;
  const cy = AH * 0.4;
  ['#D6263C', '#2F6BEA', '#93AEEA', '#6D8FE0', '#14171C', '#8A93A6'].forEach((col, i) => {
    const side = i < 3 ? 1 : -1;
    const x = cx + side * 190;
    const y = cy + ((i % 3) - 1) * 150;
    g.strokeStyle = col;
    g.lineWidth = 3;
    g.globalAlpha = 0.5;
    g.beginPath(); g.moveTo(cx, cy); g.bezierCurveTo(cx + side * 95, cy, cx + side * 95, y, x, y); g.stroke();
    g.globalAlpha = 1;
    g.fillStyle = '#fff';
    g.beginPath(); g.arc(x, y, 13, 0, 7); g.fill(); g.stroke();
  });
  g.fillStyle = '#fff';
  g.strokeStyle = BLUE;
  g.lineWidth = 3;
  g.beginPath(); g.arc(cx, cy, 58, 0, 7); g.fill(); g.stroke();
  g.fillStyle = BLUE;
  g.textAlign = 'center';
  g.font = 'italic 400 46px "Instrument Serif", Georgia, serif';
  g.fillText('Eddi', cx, cy + 14);
}
window.addEventListener('resize', cards);

if (canvas) start().catch((err) => { console.warn(err); document.body.classList.add('no-scene'); }).finally(cards);
