// Life page: one long wall of glass screens on the grid floor, in the home page's style.
// - Sport, Creative and Cooking stand side by side along a gentle curve. Each screen takes
//   its own clip's shape, all the same height on one floor line.
// - Glide along the wall with a scroll (two fingers or the wheel), by moving the pointer to
//   an edge, with the arrow keys, or with the section menu.
// - Each playing clip casts its own colours on the floor and the air around its screen.
// - Hovering a screen brings it forward. Clicking steps up to it until the clip fills the
//   window over a soft, blurred copy of its own colours; scrolling then moves clip to clip.
// - A clip cut from a longer edit can play the whole edit, with sound, in the full-window
//   view: "Turn sound on" carries on from where the loop was, "Watch from the start" starts
//   it over. From a file or from YouTube, with the site's own progress bar, so scrolling and
//   the arrow keys keep working over it.
// - An album is one screen that turns to its next photo every few seconds with a clean
//   slide. Full-window, scrolling down (or the up and down keys) goes photo to photo, and past
//   its last photo on to the next screen.
// - A clip album works the same way with clips: on the wall each clip plays through and the
//   next slides up after it; full-window, scrolling goes clip to clip and each one loops.
// The screens come from the list in life.html, which stays what phones and browsers
// without WebGL get.
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, PlaneGeometry, ShaderMaterial,
  CanvasTexture, VideoTexture, SRGBColorSpace, Vector3, Vector2, Raycaster, Color,
} from './vendor/three-gltf.min.js';

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const wide = () => window.innerWidth > 980;
const unveil = () => document.documentElement.classList.remove('stage-wait');

// Sizes, in metres of this world.
const H = 1;            // height of every screen
const LIFT = 0.07;      // every screen floats this far above the floor
const GAP = 0.16;       // between screens
const GROUP_GAP = 1.0;  // between groups
const R = 16;           // radius of the wall's curve (the viewer stands on the inside)
const FOV = 34;
const SEE = 1.26;       // half the width of wall the view takes in (smaller: bigger screens)
const EYE_Y = 1.12;
const LOOK_Y = 0.58;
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
const floorFrag = (n) => `
  #define N ${n}
  varying vec2 vP;
  uniform float time;
  uniform vec2 centre;
  uniform vec3 glowP[N];    // where the light lands in front of each screen (x, z) and the wall's angle there
  uniform vec2 glowS[N];    // half the screen's width, and how bright its light is
  uniform vec3 glowC[N];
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
    vec3 col = vec3(0.03, 0.14, 0.82) * ink;
    float alpha = ink;
    // Light spilling from the clips onto the floor, as wide as each screen.
    for (int i = 0; i < N; i++) {
      if (glowS[i].y < 0.002) continue;
      vec2 r = vP - glowP[i].xy;
      float a = glowP[i].z;
      vec2 l = vec2(dot(r, vec2(cos(a), sin(a))), dot(r, vec2(-sin(a), cos(a))));
      float gd = length(vec2(max(abs(l.x) - glowS[i].x * 0.75, 0.0), l.y * 1.4));
      float ga = exp(-gd * 2.6) * 0.3 * glowS[i].y;
      col += glowC[i] * ga;
      alpha += ga;
    }
    gl_FragColor = vec4(col / max(alpha, 0.0001), min(alpha, 1.0));
    #include <colorspace_fragment>
  }`;

// The soft light in the air behind a playing clip: a tiny, blurry copy of the clip itself,
// spread past its edges and made bright, so each part of the picture lights the air beside it.
const haloFrag = `
  uniform sampler2D map;
  uniform vec2 spread;    // the halo's size over the screen's
  uniform vec3 avg;       // the clip's overall light
  uniform float amt;
  varying vec2 vUv;
  void main() {
    vec2 at = (vUv - 0.5) * spread + 0.5;
    vec3 c = texture2D(map, clamp(at, 0.0, 1.0)).rgb;
    // Past the screen's edges the light melts into the clip's overall colour, so the edge
    // pixels do not smear out into streaks.
    float out_ = length(max(abs(at - 0.5) - 0.5, 0.0));
    c = mix(c, avg, smoothstep(0.0, 0.3, out_));
    vec3 bright = c / max(max(c.r, c.g), max(c.b, 0.04));
    vec3 col = mix(c, bright, 0.75);
    float d = length((vUv - 0.5) * 2.0);
    float a = pow(max(0.0, 1.0 - d), 1.6) * amt;
    if (a < 0.002) discard;
    gl_FragColor = vec4(col, a);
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
  uniform sampler2D map2;  // an album's next photo, sliding up from below
  uniform float slide;     // how far it has come (0 when still)
  uniform float film;
  uniform float hover;
  uniform float mirror;
  uniform float on;
  uniform vec2 size;
  varying vec2 vUv;
  float box(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
  void main() {
    vec3 col;
    float gap = 1.0;
    if (slide > 0.0) {
      col = vUv.y >= slide ? texture2D(map, vec2(vUv.x, vUv.y - slide)).rgb : texture2D(map2, vec2(vUv.x, vUv.y - slide + 1.0)).rgb;
      // A thin seam between the two photos while one slides in.
      gap = smoothstep(0.0, 0.004, abs(vUv.y - slide) * size.y - 0.006);
    } else {
      col = texture2D(map, vUv).rgb;
    }
    // Video frames arrive sRGB-encoded; decode them here so they are not brightened twice.
    col = mix(col, pow(col, vec3(2.2)), film) * (1.0 + 0.08 * hover);
    vec2 p = (vUv - 0.5) * size;
    float a = smoothstep(0.0, -0.004, box(p, size * 0.5, 0.028)) * on * gap;
    if (a < 0.01) discard;
    a *= mix(1.0, 0.22 * pow(1.0 - vUv.y, 2.5), mirror);
    gl_FragColor = vec4(col, a);
    #include <colorspace_fragment>
  }`;

const shapeOf = (s) => { const [w, h] = (s || '9:16').split(':').map(Number); return w / h; };
// A clip album's stills sit beside its clips, with the same name.
const stillOf = (clip) => clip.replace(/\.mp4$/, '.jpg');
const pagesOf = (it) => (it && (it.photos || it.clips)) || null;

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
  g.font = '400 56px "Instrument Serif", Georgia, serif';
  const words = item.cap.split(' ');
  // Wrap the caption to the screen's width, bottom left like the home screens' titles.
  const lines = [];
  let line = '';
  words.forEach((wd) => {
    const next = line ? `${line} ${wd}` : wd;
    if (g.measureText(next).width > c.width - 60 && line) { lines.push(line); line = wd; } else line = next;
  });
  lines.push(line);
  const lh = 58;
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

// Each screen's own title lies on the floor just in front of it: smaller than the group
// names, starting at the screen's left edge and no wider than the screen and the gap after
// it. One line if it fits, else two. Letters are drawn taller than they are wide, so they
// read evenly when seen at a slant across the floor.
const TITLE_DEPTH = 0.15;  // metres of floor the title takes up in front of its screen
const STRETCH = 1.5;
function floorTitle(text, w) {
  const PX = 1400;         // canvas pixels per metre (letters about 4 cm tall)
  const c = document.createElement('canvas');
  c.width = Math.round(w * PX);
  c.height = Math.round(TITLE_DEPTH * PX);
  const g = c.getContext('2d');
  const room = c.width - 4;
  const font = (size) => { g.font = `400 ${size}px "Instrument Serif", Georgia, serif`; };
  const split = () => {
    const out = [];
    let line = '';
    text.split(' ').forEach((wd) => {
      const next = line ? `${line} ${wd}` : wd;
      if (g.measureText(next).width > room && line) { out.push(line); line = wd; } else line = next;
    });
    out.push(line);
    return out;
  };
  let size = 58;
  let lines = [text];
  font(size);
  while (g.measureText(text).width > room && size > 45) { size -= 2; font(size); }
  if (g.measureText(text).width > room) {
    size = 52;
    font(size);
    lines = split();
    while ((lines.length > 2 || lines.some((l) => g.measureText(l).width > room)) && size > 34) { size -= 2; font(size); lines = split(); }
  }
  g.fillStyle = '#1F56D0';
  g.scale(1, STRETCH);
  lines.slice(0, 2).forEach((l, i) => g.fillText(l, 0, size * (0.9 + i * 1.08)));
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  const m = new Mesh(new PlaneGeometry(w, TITLE_DEPTH), new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { map: { value: t } },
    vertexShader: screenVert,
    fragmentShader: 'uniform sampler2D map; varying vec2 vUv; void main() { vec4 c = texture2D(map, vUv); gl_FragColor = vec4(c.rgb, c.a * 0.85); }',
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
      video: li.dataset.video || null,
      poster: li.querySelector('video') ? li.querySelector('video').getAttribute('poster') : null,
      kind: li.dataset.kind || null,
      photos: li.dataset.photos ? li.dataset.photos.trim().split(/\s+/) : null,
      clips: li.dataset.clips ? li.dataset.clips.trim().split(/\s+/) : null,
      // The whole edit, for the full-window view: a file (data-full) or a YouTube video
      // (data-youtube), and where in it the wall's loop starts (data-from, in seconds).
      full: li.dataset.full || null,
      youtube: li.dataset.youtube || null,
      from: Number(li.dataset.from || 0),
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
      it.h = H;
      it.w = it.h * shapeOf(it.shape);
      it.s0 = s + it.w / 2;   // its place on the wall's first round
      it.s = it.s0;            // its place on the round nearest the view
      it.group = gp;
      s += it.w + GAP;
      screens.push(it);
    });
    gp.to = s - GAP;
  });
  const length = s - GAP;
  // The wall goes round and round: after the last section comes the first again. Each screen
  // stands on whichever round of the wall is nearest the view.
  const L = length + GROUP_GAP;
  const wrapNear = (d, ref) => d + Math.round((ref - d) / L) * L;
  const angleAt = (d) => (d - length / 2) / R;
  // A point on the circle of radius r at distance d along the wall, and the way it faces.
  const onArc = (d, r, y, v) => { const a = angleAt(d); return v.set(Math.sin(a) * r, y, -Math.cos(a) * r); };

  const N = screens.length;
  const floor = new Mesh(new PlaneGeometry(80, 80), new ShaderMaterial({
    vertexShader: floorVert,
    fragmentShader: floorFrag(N),
    transparent: true,
    depthWrite: false,
    uniforms: {
      time: { value: 0 },
      centre: { value: new Vector2() },
      glowP: { value: screens.map(() => new Vector3()) },
      glowS: { value: screens.map(() => new Vector2()) },
      glowC: { value: screens.map(() => new Color()) },
    },
  }));
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);
  const fU = floor.material.uniforms;

  // A clip's light is the average colour of what it shows, a little richer, sampled from a
  // tiny copy of the frame a few times a second.
  const sampler = document.createElement('canvas');
  sampler.width = 6;
  sampler.height = 6;
  const sg = sampler.getContext('2d', { willReadFrequently: true });
  const lightOf = (it, src = it.el) => {
    try {
      sg.drawImage(src, 0, 0, 6, 6);
      const px = sg.getImageData(0, 0, 6, 6).data;
      let r = 0; let g = 0; let b = 0;
      for (let i = 0; i < px.length; i += 4) { r += px[i]; g += px[i + 1]; b += px[i + 2]; }
      const n = (px.length / 4) * 255;
      it.want.setRGB(r / n, g / n, b / n, SRGBColorSpace);
      // Light, not shade: the clip's hue made richer, at full brightness.
      const grey = (it.want.r + it.want.g + it.want.b) / 3;
      const rich = [it.want.r, it.want.g, it.want.b].map((v) => Math.max(0, grey + (v - grey) * 1.8));
      const top = Math.max(...rich, 0.001);
      it.want.setRGB(...rich.map((v) => v / top));
    } catch (err) { /* frame not ready yet */ }
  };

  // Albums: photos load as they are needed and are decoded before they go on a screen.
  // The screen holds two pictures, the photo on show and the one sliding in after it.
  const setImg = (tex, im) => {
    if (tex.image === im) return;
    const w = (x) => x.naturalWidth || x.width;
    if (!tex.image || w(tex.image) !== w(im) || tex.image.height !== (im.naturalHeight || im.height)) tex.dispose();
    tex.image = im;
    tex.needsUpdate = true;
  };
  const drawTiny = (it, a, b, k) => {
    const g = it.tiny.getContext('2d');
    const { width: w, height: h } = it.tiny;
    g.drawImage(a, 0, -k * h, w, h);
    if (b) g.drawImage(b, 0, (1 - k) * h, w, h);
    it.tinyTex.needsUpdate = true;
  };
  const paint = (it) => {
    const im = it.imgs[it.page];
    if (!it.ok[it.page]) return;
    setImg(it.texA, im);
    drawTiny(it, im, null, 0);
    lightOf(it, it.tiny);
  };
  const need = (it, k) => {
    if (it.imgs[k]) return it.imgs[k];
    const im = new Image();
    im.decoding = 'async';
    im.src = it.photos[k];
    it.imgs[k] = im;
    im.decode().then(() => { it.ok[k] = true; if (k === it.page && it.sliding < 0) paint(it); }).catch(() => {});
    return im;
  };
  // Puts an album on photo k straight away (no slide), with its neighbours loading.
  const setPage = (it, k) => {
    const n = it.photos.length;
    it.page = k;
    it.sliding = -1;
    it.U.slide.value = 0;
    it.U.map.value = it.texA;
    it.U.map2.value = it.texB;
    it.wait = 3.6;
    need(it, k);
    need(it, (k + 1) % n);
    need(it, (k + n - 1) % n);
    paint(it);
  };

  // Clip albums: two videos take turns, the clip on show and the next one waiting in the
  // other, which slides up into place as the clip on show ends.
  const queueNext = (it) => {
    const o = it.vids[1 - it.cur];
    const next = it.clips[(it.page + 1) % it.clips.length];
    if (!o.src.endsWith(next)) { o.src = next; o.preload = 'auto'; }
    if (!o.paused) o.pause();
    it.queued = true;
  };
  // Puts a clip album on clip k straight away (no slide).
  const setClip = (it, k) => {
    const v = it.vids[it.cur];
    it.page = k;
    it.sliding = -1;
    it.arming = 0;
    it.queued = false;
    it.U.slide.value = 0;
    if (!v.src.endsWith(it.clips[k])) {
      v.poster = stillOf(it.clips[k]);
      v.src = it.clips[k];
    }
    v.loop = true;
    it.el = v;
    if (it.live) it.U.map.value = it.films[it.cur];
    it.U.map2.value = it.films[1 - it.cur];
  };
  // A clip on a page of the full-window view.
  const clipPage = (it, k) => {
    const v = document.createElement('video');
    v.className = 'lf-page';
    v.muted = true;
    v.loop = true;
    v.playsInline = true;
    v.poster = stillOf(it.clips[k]);
    v.src = it.clips[k];
    return v;
  };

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
      v.preload = 'metadata';   // clips load once they come near the view
      it.el = v;
      const film = new VideoTexture(v);
      map = film;
      // Until its first frame plays, a clip shows its still.
      if (it.poster) {
        const still = new Image();
        still.src = it.poster;
        map = new CanvasTexture(still);
        map.colorSpace = SRGBColorSpace;
        still.onload = () => { map.needsUpdate = true; };
        v.addEventListener('playing', () => { it.U.map.value = film; it.U.film.value = 1; }, { once: true });
      }
    } else if (it.photos) {
      // Until its first photo is in, an album shows its name.
      map = blankArt(it, it.w, it.h);
      it.texA = map;
      it.texB = new CanvasTexture(map.image);
      it.texB.colorSpace = SRGBColorSpace;
      it.texA.anisotropy = it.texB.anisotropy = 8;
      it.imgs = [];
      it.ok = [];
      it.page = 0;
      it.sliding = -1;
      // Albums near each other take turns rather than flipping together.
      it.wait = 2.2 + (i % 3) * 1.25;
    } else if (it.clips) {
      it.vids = [0, 1].map(() => {
        const v = document.createElement('video');
        v.muted = true;
        v.loop = true;
        v.playsInline = true;
        v.crossOrigin = 'anonymous';
        v.preload = 'metadata';
        // Once either clip plays, the screen shows the clips instead of the first still.
        v.addEventListener('playing', () => {
          if (it.live) return;
          it.live = true;
          it.U.map.value = it.films[it.cur];
          it.U.film.value = 1;
        });
        return v;
      });
      it.films = it.vids.map((v) => new VideoTexture(v));
      it.cur = 0;
      it.page = 0;
      it.sliding = -1;
      it.vids[0].src = it.clips[0];
      it.el = it.vids[0];
      // Until its first clip plays, an album shows that clip's still.
      const still = new Image();
      still.src = stillOf(it.clips[0]);
      map = new CanvasTexture(still);
      map.colorSpace = SRGBColorSpace;
      still.onload = () => { map.needsUpdate = true; };
      it.texB = it.films[1];
    } else {
      map = blankArt(it, it.w, it.h);
    }
    const U = { map: { value: map }, map2: { value: it.texB || map }, slide: { value: 0 }, film: { value: it.video && !it.poster ? 1 : 0 }, hover: { value: 0 }, mirror: { value: 0 }, on: { value: reduced ? 1 : 0 }, size: { value: new Vector2(it.w, it.h) } };
    const geo = new PlaneGeometry(it.w, it.h);
    const m = new Mesh(geo, new ShaderMaterial({ vertexShader: screenVert, fragmentShader: screenFrag, transparent: true, uniforms: U }));
    const refl = new Mesh(geo, new ShaderMaterial({ vertexShader: screenVert, fragmentShader: screenFrag, transparent: true, depthWrite: false, uniforms: { ...U, mirror: { value: 1 } } }));
    refl.scale.y = -1;
    m.position.y = LIFT + it.h / 2;
    refl.position.y = -m.position.y;
    it.holder = new Group();
    it.holder.add(m, refl);
    const tw = it.w + GAP - 0.03;
    const title = floorTitle(it.cap, tw);
    title.position.set((tw - it.w) / 2, 0.002, 0.04 + TITLE_DEPTH / 2);
    it.holder.add(title);
    // Clips get their light: on the floor (see floorFrag) and in the air behind the screen.
    it.light = new Color(0, 0, 0);
    it.want = new Color(0, 0, 0);
    it.glow = 0;
    if (it.el || it.photos) {
      it.tiny = document.createElement('canvas');
      it.tiny.width = Math.max(4, Math.round(16 * Math.min(1, it.w / it.h)));
      it.tiny.height = Math.max(4, Math.round(16 * Math.min(1, it.h / it.w)));
      it.tinyTex = new CanvasTexture(it.tiny);
      it.tinyTex.colorSpace = SRGBColorSpace;
      const hw = it.w + 1.3;
      const hh = it.h + 1.0;
      it.halo = new Mesh(new PlaneGeometry(hw, hh), new ShaderMaterial({
        vertexShader: screenVert, fragmentShader: haloFrag, transparent: true, depthWrite: false,
        uniforms: { map: { value: it.tinyTex }, avg: { value: it.light }, spread: { value: new Vector2(hw / it.w, hh / it.h) }, amt: { value: 0 } },
      }));
      it.halo.position.set(0, m.position.y, -0.04);
      it.holder.add(it.halo);
    }
    it.holder.rotation.y = -angleAt(it.s);
    onArc(it.s, R, 0, it.holder.position);
    m.userData.it = it;
    it.mesh = m;
    it.refl = refl;
    it.U = U;
    it.i = i;
    it.hover = 0;
    onArc(it.s, R - 0.42, 0, fU.glowP.value[i]);
    fU.glowP.value[i].set(fU.glowP.value[i].x, fU.glowP.value[i].z, angleAt(it.s));
    fU.glowS.value[i].set(it.w / 2, 0);
    fU.glowC.value[i] = it.light;
    scene.add(it.holder);
    meshes.push(m);
    if (it.photos) need(it, 0);
  });
  groups.forEach((gp) => {
    gp.label = new Group();
    gp.label.add(floorLabel(gp.name));
    scene.add(gp.label);
  });

  const stage = document.createElement('div');
  stage.className = 'wk-stage-wrap';
  const hint = document.createElement('div');
  hint.className = 's-hint';
  stage.append(canvas, hint);
  // The full-window view: the clip itself, over a blurred copy of its own colours.
  const view = document.createElement('div');
  view.className = 'lf-view';
  view.innerHTML = '<canvas class="lf-amb" width="96" height="60"></canvas><p class="lf-view-cap"></p><p class="lf-view-keys">Scroll or arrow keys for the next clip</p><button type="button" class="lf-back">Step back</button>';
  const amb = view.querySelector('.lf-amb');
  const ag = amb.getContext('2d');
  const capEl = view.querySelector('.lf-view-cap');
  const keysEl = view.querySelector('.lf-view-keys');
  // The caption, with the photo count for an album.
  const setCap = (it) => {
    capEl.textContent = it.cap;
    if (pagesOf(it)) {
      const c = document.createElement('span');
      c.className = 'lf-view-count';
      c.textContent = `${it.page + 1} / ${pagesOf(it).length}`;
      capEl.append(c);
    }
    if (it.youtube) {
      const a = document.createElement('a');
      a.className = 'lf-yt-link';
      a.href = `https://www.youtube.com/watch?v=${encodeURIComponent(it.youtube)}`;
      a.target = '_blank';
      a.rel = 'noopener';
      a.textContent = 'Watch on YouTube \u2197';
      capEl.append(a);
    }
    keysEl.textContent = pagesOf(it) ? `Scroll or \u2191 \u2193 for ${it.photos ? 'photos' : 'clips'}, \u2190 \u2192 for the next screen` : 'Scroll or arrow keys for the next clip';
  };
  document.body.append(stage, view);
  document.body.classList.add('stage-on');

  // The section menu.
  const jump = document.querySelector('.lf-jump');
  groups.forEach((gp) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = gp.name;
    b.addEventListener('click', () => { stepBack(); goal = wrapNear(gp.from + SEE * 0.92, goal); });
    jump.append(b);
    gp.button = b;
  });
  jump.hidden = false;

  // Where along the wall the view is (`at`), and where it is heading (`goal`).
  // A link to a section (life.html#cooking) opens the wall there.
  const linked = groups.find((gp) => window.location.hash === `#${gp.id}`);
  let goal = (linked ? linked.from : 0) + SEE * 0.92;
  let at = goal;
  let focus = null;   // the screen stepped up to, if any
  let zoom = 0;       // 0 on the wall view, 1 stepped up to `focus`
  const near = { s: 0, y: 0, d: 0 };   // the stepped-up view, eased from clip to clip
  let showing = null; // the clip shown full-window, once the view has arrived
  let hot = null;
  const mouse = new Vector2(9, 9);
  const lean = new Vector2();
  let edge = 0;

  // The size and place of a clip in the full-window view: as large as fits, in the middle.
  const fitRect = (it) => {
    const W = window.innerWidth;
    const Hh = window.innerHeight;
    const h = Math.min(Hh * 0.84, (W * 0.88 * it.h) / it.w);
    return { w: (h * it.w) / it.h, h, W, Hh };
  };
  const distFor = (it) => {
    const tanH = Math.tan((FOV * Math.PI) / 360);
    const r = fitRect(it);
    return (it.h * r.Hh) / (2 * tanH * r.h);
  };

  const ray = new Raycaster();
  const pick = (e) => {
    mouse.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
    ray.setFromCamera(mouse, camera);
    const hit = ray.intersectObjects(meshes, false)[0];
    return hit ? hit.object.userData.it : null;
  };
  canvas.addEventListener('pointermove', (e) => {
    hot = focus ? null : pick(e);
    canvas.style.cursor = hot ? 'pointer' : '';
    // Near the left or right edge, the view glides that way.
    const x = e.clientX / window.innerWidth;
    edge = x < 0.07 ? -(0.07 - x) / 0.07 : x > 0.93 ? (x - 0.93) / 0.07 : 0;
  });
  canvas.addEventListener('pointerleave', () => { hot = null; edge = 0; mouse.set(9, 9); });

  // The clip in the full-window view is the very same video as on the wall, moved into the
  // page, so it carries on without a jump; a stand-in shows its picture.
  let frameEl = null;
  let viewSince = 0;
  const release = (it, el) => {
    if (el.full) el.full.stop();
    // A clip album's own pages stop loading; its screen goes on from the clip last seen.
    if (it.clips) {
      el.querySelectorAll('video').forEach((v) => { if (v !== it.el) { v.removeAttribute('src'); v.load(); } });
      if (it !== showing) setClip(it, it.page);
    }
    // Back on the wall (a video taken out of the page pauses, so it is started again).
    if (it.el && it.el.parentNode === el) { it.el.remove(); it.el.muted = true; it.el.play().catch(() => {}); }
  };

  // The whole edit behind a loop. The loop keeps playing silently, as on the wall, while the
  // whole edit loads out of sight. "Turn sound on" (or a click on the picture) starts the
  // whole edit with sound at the moment the loop is showing; "Watch from the start" starts
  // it from 0:00. Both come from a click, so browsers let the sound play. Once it plays, a
  // click on the picture pauses or plays, and the buttons fade while you watch with sound.
  let ytApi = null;
  const loadYT = () => {
    if (!ytApi) {
      ytApi = new Promise((resolve, reject) => {
        if (window.YT && window.YT.Player) { resolve(window.YT); return; }
        const was = window.onYouTubeIframeAPIReady;
        window.onYouTubeIframeAPIReady = () => { if (was) was(); resolve(window.YT); };
        const tag = document.createElement('script');
        tag.src = 'https://www.youtube.com/iframe_api';
        tag.onerror = () => { ytApi = null; reject(new Error('YouTube unavailable')); };
        document.head.append(tag);
        setTimeout(() => reject(new Error('YouTube too slow')), 9000);
      });
    }
    return ytApi;
  };
  const makeFull = (it, el, at) => {
    const box = document.createElement('div');
    box.className = 'lf-full';
    el.append(box);
    const bar = document.createElement('div');
    bar.className = 'lf-bar';
    bar.innerHTML = '<i></i>';
    const ctl = document.createElement('div');
    ctl.className = 'lf-ctl';
    ctl.innerHTML = '<button type="button" class="lf-sound">Turn sound on (recommended)</button><button type="button" class="lf-start">Watch from the start</button>';
    el.append(bar, ctl);
    const soundBtn = ctl.querySelector('.lf-sound');
    const f = { started: false, muted: true, dead: false, ready: false, want: null, busy: false, box, bar };
    const loopAt = () => it.from + (it.el ? it.el.currentTime : 0);
    const label = () => {
      if (f.failed) return;
      soundBtn.textContent = f.busy ? 'Loading\u2026' : f.started && !f.muted ? 'Turn sound off' : 'Turn sound on (recommended)';
      ctl.classList.toggle('lf-ctl--on', f.started && !f.muted);
    };
    const takeOver = () => {
      if (f.dead) return;
      f.busy = false;
      if (!f.started) {
        f.started = true;
        box.classList.add('on');
        bar.classList.add('on');
        if (it.el) it.el.pause();
      }
      label();
      idle();
    };
    // Starts the whole edit at t (seconds) with sound; if the browser still holds the sound
    // back, it plays muted and the sound button stays up.
    f.go = (t) => {
      if (f.failed) return;
      f.want = t;
      f.busy = true;
      label();
      if (f.ready) f.begin(t);
    };
    if (it.full) {
      const v = document.createElement('video');
      v.src = it.full;
      v.preload = 'auto';
      v.playsInline = true;
      v.loop = true;
      v.muted = true;
      box.append(v);
      f.el = v;
      v.addEventListener('loadedmetadata', () => { f.ready = true; if (f.want != null) f.begin(f.want); }, { once: true });
      f.begin = (t) => {
        v.currentTime = Math.min(Math.max(0, v.duration - 0.2), t);
        v.muted = false;
        v.play().then(() => { f.muted = false; takeOver(); }).catch(() => { v.muted = true; f.muted = true; v.play().then(takeOver).catch(() => {}); });
      };
      f.time = () => v.currentTime;
      f.dur = () => v.duration || 0;
      f.seek = (t) => { v.currentTime = t; };
      f.setMuted = (m) => { v.muted = m; f.muted = m; if (!m && v.paused) v.play().catch(() => {}); label(); };
      f.toggle = () => { if (v.paused) v.play().catch(() => {}); else v.pause(); };
      f.stop = () => { f.dead = true; v.pause(); v.removeAttribute('src'); v.load(); };
    } else {
      const slot = document.createElement('div');
      box.append(slot);
      let check = 0;
      f.begin = (t) => {
        const p = f.player;
        p.seekTo(t, true);
        p.unMute();
        p.setVolume(100);
        p.playVideo();
        // Still not playing or loading after a few seconds: the browser held the sound back.
        clearTimeout(check);
        check = setTimeout(() => {
          const st = p.getPlayerState();
          if (!f.dead && st !== 1 && st !== 3) { p.mute(); f.muted = true; p.playVideo(); }
        }, 4000);
      };
      f.time = () => (f.player && f.player.getCurrentTime ? f.player.getCurrentTime() : 0);
      f.dur = () => (f.player && f.player.getDuration ? f.player.getDuration() : 0);
      f.seek = (t) => { if (f.player) f.player.seekTo(t, true); };
      f.setMuted = (m) => {
        const p = f.player;
        if (!p) return;
        if (m) p.mute(); else { p.unMute(); p.setVolume(100); if (p.getPlayerState() !== 1) p.playVideo(); }
        f.muted = m;
        label();
      };
      f.toggle = () => { const p = f.player; if (p.getPlayerState() === 1) p.pauseVideo(); else p.playVideo(); };
      f.stop = () => { f.dead = true; clearTimeout(check); if (f.player && f.player.destroy) f.player.destroy(); };
      loadYT().then((YT) => {
        if (f.dead) return;
        f.player = new YT.Player(slot, {
          host: 'https://www.youtube-nocookie.com',
          videoId: it.youtube,
          width: '100%',
          height: '100%',
          playerVars: { autoplay: 0, controls: 0, disablekb: 1, fs: 0, iv_load_policy: 3, playsinline: 1, rel: 0, start: Math.floor(at != null ? at : loopAt()) },
          events: {
            onReady: () => { if (f.dead) return; f.ready = true; if (f.want != null) f.begin(f.want); },
            onStateChange: (e) => {
              if (e.data === 1) { f.muted = f.player.isMuted(); takeOver(); }
            },
          },
        });
      }).catch(() => {
        // YouTube is out of reach (blocked or offline): the button opens the video there.
        f.failed = true;
        f.busy = false;
        soundBtn.textContent = 'Watch on YouTube \u2197';
        ctl.querySelector('.lf-start').hidden = true;
      });
    }
    const stop = (e) => { e.stopPropagation(); };
    soundBtn.addEventListener('click', (e) => {
      stop(e);
      if (f.failed) { window.open(`https://www.youtube.com/watch?v=${encodeURIComponent(it.youtube)}`, '_blank', 'noopener'); return; }
      if (f.busy) return;
      if (!f.started) f.go(loopAt());
      else f.setMuted(!f.muted);
    });
    ctl.querySelector('.lf-start').addEventListener('click', (e) => {
      stop(e);
      if (!f.started) f.go(0);
      else { f.seek(0); if (f.muted) f.setMuted(false); }
    });
    // A click on the picture: before the whole edit plays, the same as turning the sound on;
    // after, pause and play.
    f.click = () => {
      if (f.busy || f.failed) return;
      if (!f.started) f.go(loopAt());
      else f.toggle();
    };
    // While you watch with sound, the buttons fade after a moment and come back with the mouse.
    let idleT = 0;
    const idle = () => {
      el.classList.remove('lf-idle');
      clearTimeout(idleT);
      idleT = setTimeout(() => { if (f.started && !f.muted) el.classList.add('lf-idle'); }, 2200);
    };
    el.addEventListener('pointermove', idle);
    // Remade after a resize while the whole edit was playing: carry on from there.
    if (at != null) f.go(at);
    // The progress bar: click or drag along it to move through the edit.
    const scrub = (e) => {
      const r = bar.getBoundingClientRect();
      const d = f.dur();
      if (d) f.seek(Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) * d);
    };
    bar.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      bar.setPointerCapture(e.pointerId);
      scrub(e);
      const move = (m) => scrub(m);
      bar.addEventListener('pointermove', move);
      bar.addEventListener('pointerup', () => bar.removeEventListener('pointermove', move), { once: true });
    });
    bar.addEventListener('click', stop);
    label();
    return f;
  };
  const pageEl = (it, k) => {
    const im = need(it, k).cloneNode();
    im.className = 'lf-page';
    im.alt = '';
    return im;
  };
  const makeFrame = (it, at = null) => {
    const r = fitRect(it);
    const el = document.createElement('div');
    el.className = 'lf-frame';
    el.style.width = `${r.w}px`;
    el.style.height = `${r.h}px`;
    el.style.borderRadius = `${(0.028 / it.h) * r.h}px`;
    if (it.clips) {
      // The clip on the screen carries on full-window; after a resize, the clip last seen.
      el.classList.add('lf-frame--album');
      const v = it.el.src.endsWith(it.clips[it.page]) ? it.el : clipPage(it, it.page);
      v.classList.add('lf-page');
      v.style.transform = '';
      el.append(v);
      v.play().catch(() => {});
      it.pageVid = v;
    } else if (it.el) {
      el.append(it.el);
      it.el.muted = false;
      it.el.play().catch(() => {});
      if (it.full || it.youtube) el.full = makeFull(it, el, at);
    } else if (it.photos) {
      el.classList.add('lf-frame--album');
      el.append(pageEl(it, it.page));
    } else {
      if (!it.pic) { it.pic = new Image(); it.pic.src = it.U.map.value.image.toDataURL('image/jpeg', 0.9); }
      el.append(it.pic);
    }
    // A click on a clip pauses or plays it; on an album it turns to the next photo or clip.
    el.addEventListener('click', () => {
      if (pagesOf(it)) pageBy(1);
      else if (el.full) el.full.click();
      else if (it.el) { if (it.el.paused) it.el.play().catch(() => {}); else it.el.pause(); }
    });
    return el;
  };
  const hide = () => {
    if (!showing) return;
    const it = showing;
    const el = frameEl;
    showing = null;
    frameEl = null;
    view.classList.remove('on');
    if (it.el) it.el.muted = true;
    setTimeout(() => { release(it, el); el.remove(); }, 450);
  };
  // Shows a clip full-window. With `dir`, the clip on show slides away that way and this one
  // slides in from the other side, at once: sideways, or up and down after a vertical scroll.
  const show = (it, dir = 0, axis = 'x') => {
    const old = showing;
    const oldEl = frameEl;
    showing = it;
    // Remade for the same clip (the window was resized): the whole edit carries on.
    const at = old === it && oldEl && oldEl.full && oldEl.full.started ? oldEl.full.time() : null;
    frameEl = makeFrame(it, at);
    view.insertBefore(frameEl, capEl);
    setCap(it);
    if (!view.classList.contains('on')) { viewSince = performance.now(); view.classList.add('on'); }
    if (oldEl) {
      const move = (k) => (axis === 'y' ? `translateY(${k * 24}vh)` : `translateX(${k * 28}vw)`);
      frameEl.style.transform = move(dir);
      frameEl.style.opacity = '0';
      void frameEl.offsetWidth;
      frameEl.style.transform = '';
      frameEl.style.opacity = '';
      oldEl.style.transform = move(-dir);
      oldEl.style.opacity = '0';
      oldEl.style.pointerEvents = 'none';
      setTimeout(() => { release(old, oldEl); oldEl.remove(); }, 420);
    }
  };
  const goTo = (it, dir = 0, axis = 'x') => {
    if (it === focus) return;
    // The round of the wall nearest the screen stepped up from (so the last screen leads on
    // to the first, and back).
    it.s = wrapNear(it.s0, focus ? focus.s : at);
    if (!focus) { near.s = it.s; near.y = LIFT + it.h / 2; near.d = distFor(it); }
    focus = it;
    hot = null;
    goal = it.s;
    // An album stepped up to holds the photo it shows (finishing a slide under way); one
    // reached from the screen before starts at its first photo, and scrolling back into
    // it lands on its last.
    if (it.photos) {
      const last = it.photos.length - 1;
      if (!showing) setPage(it, it.sliding >= 0 ? it.next : it.page);
      else setPage(it, axis === 'y' && dir < 0 ? last : 0);
    }
    if (it.clips) {
      const last = it.clips.length - 1;
      if (!showing) {
        // A slide under way finishes at once: the clip coming in is the one stepped up to.
        if (it.sliding >= 0) {
          it.vids[it.cur].pause();
          it.cur = 1 - it.cur;
          setClip(it, it.next);
        } else if (it.arming) {
          it.vids[1 - it.cur].pause();
          setClip(it, it.page);
        }
      } else setClip(it, axis === 'y' && dir < 0 ? last : 0);
    }
    // Already full-window: change clip there and then; the wall catches up out of sight.
    if (showing) show(it, dir || Math.sign(it.i - showing.i), axis);
  };
  // Photo to photo, or clip to clip, in an album shown full-window; past either end, on to
  // the next screen.
  const pageBy = (dir) => {
    const it = showing;
    if (!pagesOf(it) || it !== focus) return;
    const k = it.page + dir;
    if (k < 0 || k >= pagesOf(it).length) {
      const to = neighbour(dir);
      if (to !== it) goTo(to, dir, 'y');
      return;
    }
    const old = frameEl.querySelector('.lf-page:last-child');
    let pg;
    if (it.photos) {
      setPage(it, k);
      pg = pageEl(it, k);
    } else {
      it.page = k;
      pg = clipPage(it, k);
      it.pageVid = pg;
    }
    pg.style.transform = `translateY(${dir * 100}%)`;
    frameEl.append(pg);
    void pg.offsetWidth;
    pg.style.transform = '';
    if (it.clips) pg.play().catch(() => {});
    if (old) {
      old.style.transform = `translateY(${-dir * 100}%)`;
      setTimeout(() => {
        old.remove();
        // A clip page of its own stops loading; the screen's own clip goes back to the wall.
        if (it.clips && old !== it.el) { old.removeAttribute('src'); old.load(); }
      }, 480);
    }
    setCap(it);
  };
  const stepBack = () => {
    hide();
    focus = null;
  };
  const neighbour = (dir) => screens[(focus.i + dir + N) % N];
  canvas.addEventListener('click', (e) => {
    const it = pick(e);
    if (!it || it === focus) { stepBack(); return; }
    goTo(it);
  });
  view.querySelector('.lf-back').addEventListener('click', stepBack);
  // A click on the blurred colours steps back.
  view.addEventListener('click', (e) => { if (e.target === view || e.target === amb || e.target === capEl) stepBack(); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') stepBack();
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && focus) {
      e.preventDefault();
      const dir = e.key === 'ArrowDown' ? 1 : -1;
      if (showing && showing === focus && pagesOf(showing)) pageBy(dir);
      else goTo(neighbour(dir), dir, 'y');
      return;
    }
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const dir = e.key === 'ArrowRight' ? 1 : -1;
    if (focus) goTo(neighbour(dir), dir);
    else goal += dir * SEE * 0.48;
  });
  // Two-finger scrolls and the wheel move along the wall, or from clip to clip when one is
  // stepped up to. There, one swipe moves one clip: a trackpad keeps sending scrolls while a
  // swipe coasts, and those are skipped, but a pause or a fresh push (scrolls suddenly
  // growing again) starts the next swipe straight away.
  let swipe = 0;
  let lastWheel = 0;
  let lastAbs = 0;
  let movedAt = 0;
  let locked = false;
  window.addEventListener('wheel', (e) => {
    if (e.ctrlKey || !document.body.classList.contains('stage-on')) return;
    e.preventDefault();
    const px = e.deltaMode === 1 ? 32 : 1;
    const d = (e.deltaX + e.deltaY) * px;
    if (focus) {
      const now = performance.now();
      const a = Math.abs(d);
      if (now - lastWheel > 110 || (a > lastAbs * 1.5 && a > 4 && now - movedAt > 260)) { locked = false; swipe = 0; }
      lastWheel = now;
      lastAbs = a;
      if (locked) return;
      swipe += d;
      if (Math.abs(swipe) > 30) {
        const dir = Math.sign(swipe);
        // Up and down scrolls page through an album; sideways ones go screen to screen.
        const vert = Math.abs(e.deltaY) >= Math.abs(e.deltaX);
        if (vert && showing && showing === focus && pagesOf(showing)) pageBy(dir);
        else goTo(neighbour(dir), dir, vert ? 'y' : 'x');
        locked = true;
        movedAt = now;
      }
      return;
    }
    goal += d * SEE * 0.00128;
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
  let tick = 0;
  let shown = false;
  const frame = (now) => {
    const dt = Math.min(0.05, (now - prev) / 1000);
    prev = now;
    if (!document.hidden && document.body.classList.contains('stage-on')) {
      t += dt;
      tick += 1;
      const W = window.innerWidth;
      const Hh = window.innerHeight;
      if (canvas.width !== Math.round(W * renderer.getPixelRatio()) || canvas.height !== Math.round(Hh * renderer.getPixelRatio())) renderer.setSize(W, Hh, false);
      canvas.style.width = `${W}px`;
      canvas.style.height = `${Hh}px`;
      camera.aspect = W / Hh;
      const tanH = Math.tan((FOV * Math.PI) / 360);

      if (edge && !focus) goal += edge * dt * SEE * 0.96;
      // Weighted glide: the view eases toward its goal, never jumps.
      const ease = 1 - Math.exp(-dt * (reduced ? 30 : 4.2));
      at += (goal - at) * ease;
      // Every screen and section name moves to the round of the wall nearest the view (the
      // screen stepped up to stays on its own).
      screens.forEach((it) => {
        if (it !== focus) it.s = wrapNear(it.s0, at);
        it.holder.rotation.y = -angleAt(it.s);
        const g = fU.glowP.value[it.i];
        onArc(it.s, R - 0.42, 0, g);
        g.set(g.x, g.z, angleAt(it.s));
      });
      groups.forEach((gp) => {
        const d = wrapNear(gp.from, at);
        gp.label.rotation.y = -angleAt(d);
        onArc(d, R - 0.4, 0.002, gp.label.position);
      });
      zoom += ((focus ? 1 : 0) - zoom) * (1 - Math.exp(-dt * (reduced ? 30 : 3.6)));
      if (mouse.x < 5) lean.lerp(mouse, 1 - Math.exp(-dt * 2.5));

      // The view along the wall: back from it far enough to take in SEE either side.
      const dist = SEE / (tanH * camera.aspect) + 0.6;
      onArc(at, R - dist, EYE_Y, eyeWall);
      onArc(at, R, LOOK_Y, lookWall);
      side.set(Math.cos(angleAt(at)), 0, Math.sin(angleAt(at)));
      eyeWall.addScaledVector(side, lean.x * 0.22 * (1 - zoom));
      eyeWall.y += lean.y * 0.08 * (1 - zoom);
      // Stepped up to one screen: square-on, at the size the full-window view shows it.
      if (focus) {
        const e2 = 1 - Math.exp(-dt * (reduced ? 30 : 5));
        near.s += (focus.s - near.s) * e2;
        near.y += (LIFT + focus.h / 2 - near.y) * e2;
        near.d += (distFor(focus) - near.d) * e2;
        onArc(near.s, R - near.d, near.y, eyeNear);
        onArc(near.s, R, near.y, lookNear);
        // Once there, the clip takes over the window.
        const arrived = zoom > 0.985 && Math.abs(near.s - focus.s) < 0.004 && Math.abs(near.d - distFor(focus)) < 0.01;
        if (arrived && showing !== focus) show(focus);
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
        const on = reduced ? 1 : Math.min(1, Math.max(0, (t - 0.15 - it.i * 0.05) / 0.5));
        it.U.on.value = on;
        // The screen stepped up to holds still, so the full-window clip lands exactly on it.
        const bob = reduced ? 0 : Math.sin(t * 0.9 + it.i * 2.1) * 0.008 * (it === focus ? 1 - k : 1);
        onArc(it.s, R - it.hover * 0.14, 0, it.holder.position);
        it.mesh.position.y = LIFT + it.h / 2 + bob + it.hover * 0.02;
        it.refl.position.y = -it.mesh.position.y;
        if (it.el) {
          // Clips play only while near the view.
          const close = Math.abs(it.s - at) < SEE * 1.6 || it === showing;
          if (!reduced) {
            // (a clip album's clip held at its end while the next one starts is left be)
            const held = it.clips && (it.arming || it.sliding >= 0);
            if (close && it.el.paused && it !== showing && !held) it.el.play().catch(() => {});
            else if (!close && !it.el.paused) it.el.pause();
          }
          if (close && tick % 6 === it.i % 6 && it.el.readyState >= 2) lightOf(it);
          if (close && tick % 3 === 0 && it.el.readyState >= 2) {
            it.tiny.getContext('2d').drawImage(it.el, 0, 0, it.tiny.width, it.tiny.height);
            it.tinyTex.needsUpdate = true;
          }
          const lit = !it.el.paused || (it.clips && (it.arming || it.sliding >= 0));
          it.glow += ((close && lit ? 1 : 0) * on - it.glow) * (1 - Math.exp(-dt * 2));
          it.light.lerp(it.want, 1 - Math.exp(-dt * 3));
          it.halo.material.uniforms.amt.value = 0.7 * it.glow;
          fU.glowS.value[it.i].y = it.glow;
        }
        if (it.clips && it !== showing) {
          const close = Math.abs(it.s - at) < SEE * 1.6;
          const v = it.el;
          const o = it.vids[1 - it.cur];
          if (close && !it.queued) queueNext(it);
          if (it.sliding >= 0) {
            // The next clip slides up into place while the one before plays out.
            it.sliding = Math.min(1, it.sliding + dt / 0.85);
            const p = it.sliding;
            it.U.slide.value = p < 0.5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2;
            if (p >= 1) {
              v.pause();
              it.cur = 1 - it.cur;
              setClip(it, it.next);
            }
          } else if (it.arming) {
            // The slide waits for the next clip's first frames, so it never brings in a blank;
            // the clip on show holds its last frame meanwhile.
            it.arming += dt;
            if (o.currentTime > 0.04) {
              it.arming = 0;
              it.U.map2.value = it.films[1 - it.cur];
              it.sliding = 0;
            } else if (it.arming > 2.5 || !close || it === focus) {
              it.arming = 0;
              o.pause();
              v.loop = true;
              if (v.paused) v.play().catch(() => {});
            }
          } else {
            if (!close && !o.paused) o.pause();
            // Near the end of the clip on show, the next one (loaded and waiting) starts.
            const end = v.duration - 1.15;
            if (!reduced && close && !showing && it !== focus && on >= 1 && it.live && !v.paused && end > 0 && v.currentTime > end && o.readyState >= 2 && it.clips.length > 1) {
              o.currentTime = 0;
              o.play().catch(() => {});
              v.loop = false;
              it.next = (it.page + 1) % it.clips.length;
              it.arming = 0.0001;
            }
          }
        }
        if (it.photos) {
          const n = it.photos.length;
          const close = Math.abs(it.s - at) < SEE * 1.6;
          if (close) need(it, (it.page + 1) % n);
          if (it.sliding >= 0) {
            // The next photo slides up into place.
            it.sliding = Math.min(1, it.sliding + dt / 0.85);
            const p = it.sliding;
            const e = p < 0.5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2;
            it.U.slide.value = e;
            if (tick % 2 === 0) drawTiny(it, it.imgs[it.page], it.imgs[it.next], e);
            if (tick % 6 === it.i % 6) lightOf(it, it.tiny);
            if (p >= 1) {
              [it.texA, it.texB] = [it.texB, it.texA];
              setPage(it, it.next);
            }
          } else if (!reduced && close && !showing && it !== focus && on >= 1 && it.ok[it.page]) {
            it.wait -= dt;
            const nx = (it.page + 1) % n;
            if (it.wait <= 0 && it.ok[nx]) {
              setImg(it.texB, it.imgs[nx]);
              it.next = nx;
              it.sliding = 0;
            }
          }
          it.glow += ((close && it.ok[it.page] ? 1 : 0) * on - it.glow) * (1 - Math.exp(-dt * 2));
          it.light.lerp(it.want, 1 - Math.exp(-dt * 3));
          it.halo.material.uniforms.amt.value = 0.7 * it.glow;
          fU.glowS.value[it.i].y = it.glow;
        }
      });
      // The full-window view's backdrop: the clip, tiny and blurred, filling the window.
      const full = frameEl && frameEl.full;
      if (full && full.started) {
        const d = full.dur();
        full.bar.firstChild.style.transform = `scaleX(${d ? full.time() / d : 0})`;
      }
      if (showing && tick % 2 === 0) {
        const src = (full && full.started && full.el) || (showing.clips && showing.pageVid) || showing.el || showing.pic || showing.imgs[showing.page];
        const sw = src.videoWidth || src.naturalWidth;
        const sh = src.videoHeight || src.naturalHeight;
        if (sw && sh) {
          const a = W / Hh;
          const cw = Math.min(sw, sh * a);
          const ch = cw / a;
          try { ag.drawImage(src, (sw - cw) / 2, (sh - ch) / 2, cw, ch, 0, 0, amb.width, amb.height); } catch (err) { /* not ready */ }
        }
      }
      // The section in view is marked in the menu.
      const m = ((at % L) + L) % L;
      const inside = (gp, d) => d >= gp.from - GROUP_GAP / 2 && d <= gp.to + GROUP_GAP / 2;
      groups.forEach((gp) => gp.button.classList.toggle('on', inside(gp, m) || inside(gp, m - L)));
      document.body.classList.toggle('lf-near', Boolean(focus));

      if (hot && hot !== focus) {
        hot.mesh.localToWorld(corner.set(hot.w / 2, hot.h / 2, 0)).project(camera);
        hint.textContent = pagesOf(hot) ? 'Open' : 'Play';
        hint.style.transform = `translate(${((corner.x + 1) / 2) * W}px, ${((1 - corner.y) / 2) * Hh}px) translate(-100%, 0)`;
      }
      hint.classList.toggle('on', Boolean(hot) && hot !== focus);
      // Once the full-window view covers it, the wall rests.
      if (!showing || now - viewSince < 600) renderer.render(scene, camera);
      if (!shown) { shown = true; requestAnimationFrame(unveil); }
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);

  // Narrow windows fall back to the plain list.
  window.addEventListener('resize', () => {
    const on = wide();
    if (!on) stepBack();
    document.body.classList.toggle('stage-on', on);
    jump.hidden = !on;
    if (showing) show(showing);
  });
}
start();
