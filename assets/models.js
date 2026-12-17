// Simple models of each project for the Work page, in black with blue accents.
// Each builder fills `g` with the model (standing on y = 0, centred on the origin) and
// returns the view it was framed for; the Work stage only uses the model.
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, PlaneGeometry, BoxGeometry, CylinderGeometry,
  MeshStandardMaterial, MeshBasicMaterial, HemisphereLight, DirectionalLight, CanvasTexture,
  SRGBColorSpace, PMREMGenerator, ACESFilmicToneMapping, GLTFLoader, MeshoptDecoder, RoomEnvironment, Euler,
} from './vendor/three-gltf.min.js';

const M = (color, o = {}) => new MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.05, ...o });
const WHITE = M(0x15171c, { roughness: 0.42, metalness: 0.25 });   // the main body colour: black
const DARK = M(0x30343d, { roughness: 0.5, metalness: 0.2 });      // second tone: dark grey
const BLUE = M(0x2f6bea, { roughness: 0.45 });
const GREY = M(0x6a7386, { roughness: 0.5, metalness: 0.2 });
const CARBON = M(0x101216, { roughness: 0.32, metalness: 0.35 });
const METAL = M(0x9aa3b5, { roughness: 0.28, metalness: 0.85 });
const STEEL = M(0xcfd5e2, { roughness: 0.2, metalness: 0.9 });
const RUBBER = M(0x0b0c0f, { roughness: 0.9, metalness: 0 });
const GLASS = new MeshStandardMaterial({ color: 0xbfd2ff, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.28 });
const GLOW = M(0x8fb1ff, { emissive: 0x2f6bea, emissiveIntensity: 0.9 });

const at = (o, x = 0, y = 0, z = 0) => { o.position.set(x, y, z); return o; };
const box = (w, h, d, m, x = 0, y = 0, z = 0) => at(new Mesh(new BoxGeometry(w, h, d), m), x, y, z);
// A box with rounded edges: every point is pulled back to an inner box, then pushed out by r.
const rbox = (w, h, d, r, m, x = 0, y = 0, z = 0) => {
  r = Math.min(r, w / 2, h / 2, d / 2);
  const n = 5;
  const geo = new BoxGeometry(w, h, d, n, n, n);
  const P = geo.attributes.position, N = geo.attributes.normal;
  const lim = [w / 2 - r, h / 2 - r, d / 2 - r];
  for (let i = 0; i < P.count; i += 1) {
    const v = [P.getX(i), P.getY(i), P.getZ(i)];
    const c = v.map((q, k) => Math.max(-lim[k], Math.min(lim[k], q)));
    let dv = v.map((q, k) => q - c[k]);
    let len = Math.hypot(...dv);
    if (len < 1e-6) { dv = [N.getX(i), N.getY(i), N.getZ(i)]; len = 1; }
    dv = dv.map((q) => q / len);
    P.setXYZ(i, c[0] + dv[0] * r, c[1] + dv[1] * r, c[2] + dv[2] * r);
    N.setXYZ(i, dv[0], dv[1], dv[2]);
  }
  return at(new Mesh(geo, m), x, y, z);
};
const cyl = (r, h, m, x = 0, y = 0, z = 0, r2 = r, seg = 48) => at(new Mesh(new CylinderGeometry(r2, r, h, seg), m), x, y, z);
// A cylinder lying along x or z.
const rod = (r, len, m, axis, x = 0, y = 0, z = 0) => { const o = cyl(r, len, m, x, y, z, r, 24); if (axis === 'x') o.rotation.z = Math.PI / 2; else o.rotation.x = Math.PI / 2; return o; };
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
const tex = (c) => { const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t; };
// A screenshot cropped to a screen shape, with rounded corners.
const screenTex = (src, ratio, pos = 0, round = 0.05) => new Promise((res) => {
  const im = new Image();
  im.onload = () => {
    const c = document.createElement('canvas');
    c.width = 900;
    c.height = Math.round(900 * ratio);
    const g = c.getContext('2d');
    g.beginPath();
    g.roundRect(0, 0, c.width, c.height, c.width * round);
    g.clip();
    g.fillStyle = '#fff';
    g.fillRect(0, 0, c.width, c.height);
    const s = Math.max(c.width / im.width, c.height / im.height);
    g.drawImage(im, (c.width - im.width * s) / 2, (c.height - im.height * s) * pos, im.width * s, im.height * s);
    res(tex(c));
  };
  im.onerror = () => res(null);
  im.src = src;
});
const screen = (w, h, t) => new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ map: t, toneMapped: false, transparent: true }));
// A keyboard drawn once as a picture: far cheaper than eighty small boxes.
const keysTex = () => {
  const c = document.createElement('canvas');
  c.width = 1040; c.height = 400;
  const g = c.getContext('2d');
  g.fillStyle = '#0d0f13';
  g.fillRect(0, 0, c.width, c.height);
  const rows = [14, 14, 13, 12, 9];
  rows.forEach((n, r) => {
    const y = 10 + r * 78, gap = 8;
    const wide = r === 4 ? [1, 1, 1, 5.6, 1, 1, 1, 1, 1] : null;
    const total = wide ? wide.reduce((p, q) => p + q, 0) : n;
    const unit = (c.width - 20 - gap * (n - 1)) / total;
    let x = 10;
    for (let i = 0; i < n; i += 1) {
      const w = unit * (wide ? wide[i] : 1);
      g.fillStyle = '#1d2027';
      g.beginPath(); g.roundRect(x, y, w, 66, 9); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.05)';
      g.beginPath(); g.roundRect(x + 3, y + 3, w - 6, 30, 7); g.fill();
      x += w + gap;
    }
  });
  return tex(c);
};

// Each builder fills `g` (the part that turns) and `floor` (the shadow, which stays put),
// and returns where the camera sits and looks.
export const build = {
  // A quadcopter: two carbon plates on standoffs, four arms with motors and two-blade
  // props, a battery on top, a camera in front and skids underneath.
  async drone(g, floor) {
    const Y = 0.4;
    g.add(rbox(0.56, 0.018, 0.34, 0.008, CARBON, 0, Y, 0), rbox(0.5, 0.018, 0.3, 0.008, CARBON, 0, Y + 0.1, 0));
    [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([sx, sz]) => g.add(cyl(0.012, 0.1, STEEL, sx * 0.2, Y + 0.05, sz * 0.11, 0.012, 12)));
    // flight controller and companion computer between the plates
    g.add(rbox(0.2, 0.05, 0.2, 0.01, M(0x1c3f8f, { roughness: 0.5 }), -0.06, Y + 0.04, 0), rbox(0.16, 0.012, 0.12, 0.004, M(0x2a7a4b, { roughness: 0.6 }), 0.12, Y + 0.03, 0));
    // battery with a strap
    g.add(rbox(0.36, 0.085, 0.17, 0.02, DARK, -0.02, Y + 0.155, 0), rbox(0.07, 0.092, 0.178, 0.01, BLUE, -0.02, Y + 0.155, 0));
    // camera
    g.add(rbox(0.07, 0.09, 0.1, 0.012, DARK, 0.3, Y + 0.04, 0));
    g.add(rod(0.032, 0.03, RUBBER, 'x', 0.345, Y + 0.04, 0), rod(0.022, 0.034, M(0x1a2c66, { roughness: 0.1, metalness: 0.6 }), 'x', 0.347, Y + 0.04, 0));
    [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([sx, sz], i) => {
      const x = sx * 0.56, z = sz * 0.56;
      const arm = new Group();
      arm.add(rbox(0.6, 0.03, 0.07, 0.012, CARBON, 0.3, 0, 0));
      arm.position.set(sx * 0.16, Y + 0.05, sz * 0.1);
      arm.rotation.y = Math.atan2(-(z - sz * 0.1), x - sx * 0.16);
      g.add(arm);
      // motor: base, bell, shaft
      g.add(cyl(0.062, 0.02, DARK, x, Y + 0.075, z), cyl(0.07, 0.055, METAL, x, Y + 0.115, z, 0.066), cyl(0.07, 0.012, CARBON, x, Y + 0.148, z), cyl(0.012, 0.04, STEEL, x, Y + 0.17, z, 0.012, 16));
      // two-blade prop with a little pitch, and a faint disc for the sweep
      const prop = new Group();
      [1, -1].forEach((s) => { const b = rbox(0.3, 0.008, 0.055, 0.004, i % 2 ? CARBON : BLUE, s * 0.16, 0, 0); b.rotation.x = s * 0.22; prop.add(b); });
      prop.add(cyl(0.022, 0.022, CARBON, 0, 0, 0));
      prop.position.set(x, Y + 0.18, z); prop.rotation.y = 0.5 + i * 0.9; g.add(prop);
      g.add(cyl(0.31, 0.004, new MeshStandardMaterial({ color: 0x2f6bea, transparent: true, opacity: 0.09, roughness: 0.3, depthWrite: false }), x, Y + 0.181, z));
      // LED under the arm tip
      g.add(rbox(0.03, 0.012, 0.03, 0.004, i < 2 ? GLOW : M(0xff5a52, { emissive: 0xd6352c, emissiveIntensity: 0.8 }), x * 0.8, Y + 0.03, z * 0.8));
    });
    // landing skids
    [1, -1].forEach((s) => {
      g.add(rod(0.016, 0.62, RUBBER, 'x', 0, 0.016, s * 0.22));
      [0.16, -0.16].forEach((x) => { const leg = cyl(0.011, 0.41, CARBON, x, 0.2, s * 0.185, 0.011, 12); leg.rotation.x = s * 0.18; g.add(leg); });
    });
    floor.add(shadow(1.2, 1.2)); return { eye: [3.3, 2.3, 3.9], look: [0, 0.3, 0] };
  },
  // The phantom printer: an aluminium frame, a bed on lead screws, a gantry with two syringe
  // extruders and a UV lamp, and a part on the bed that fades from clear to blue.
  async printer(g, floor) {
    const P = 0.055, W = 0.62, D = 0.52, H = 1.32;
    [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([sx, sz]) => {
      g.add(rbox(P, H, P, 0.008, WHITE, sx * W, H / 2 + 0.03, sz * D));
      g.add(cyl(0.04, 0.03, RUBBER, sx * W, 0.015, sz * D));
      // corner brackets
      g.add(rbox(0.1, 0.1, 0.012, 0.004, DARK, sx * (W - 0.07), H - 0.05, sz * (D + 0.02)), rbox(0.1, 0.1, 0.012, 0.004, DARK, sx * (W - 0.07), 0.13, sz * (D + 0.02)));
    });
    [1, -1].forEach((s) => {
      g.add(rbox(W * 2, P, P, 0.008, WHITE, 0, H, s * D), rbox(P, P, D * 2, 0.008, WHITE, s * W, H, 0), rbox(W * 2, P, P, 0.008, WHITE, 0, 0.06, s * D), rbox(P, P, D * 2, 0.008, WHITE, s * W, 0.06, 0));
      // lead screws and guide rods for the bed
      g.add(cyl(0.012, H - 0.12, STEEL, s * (W - 0.09), H / 2, 0, 0.012, 16), cyl(0.008, H - 0.12, METAL, s * (W - 0.09), H / 2, 0.12, 0.008, 12), cyl(0.008, H - 0.12, METAL, s * (W - 0.09), H / 2, -0.12, 0.008, 12));
      g.add(rbox(0.09, 0.09, 0.09, 0.012, DARK, s * (W - 0.09), 0.13, 0));
      g.add(rbox(0.14, 0.035, 0.36, 0.008, DARK, s * (W - 0.11), 0.3, 0));
      // side rails the gantry rides on
      g.add(rod(0.012, D * 2 - 0.1, STEEL, 'z', s * (W - 0.03), 1.06, 0));
    });
    // bed: carrier, plate, glass
    g.add(rbox(1.0, 0.025, 0.78, 0.008, DARK, 0, 0.31, 0), rbox(0.86, 0.02, 0.7, 0.006, METAL, 0, 0.335, 0), rbox(0.82, 0.008, 0.66, 0.002, GLASS, 0, 0.35, 0));
    // gantry
    g.add(rod(0.011, W * 2 - 0.1, STEEL, 'x', 0, 1.085, 0.07), rod(0.011, W * 2 - 0.1, STEEL, 'x', 0, 1.035, 0.07));
    [1, -1].forEach((s) => g.add(rbox(0.07, 0.11, 0.12, 0.012, DARK, s * (W - 0.03), 1.06, 0.07)));
    // print head with two syringes
    const hx = 0.06, hz = 0.07;
    g.add(rbox(0.24, 0.17, 0.11, 0.016, DARK, hx, 1.05, hz), rbox(0.2, 0.05, 0.1, 0.01, WHITE, hx, 0.94, hz + 0.02));
    [-1, 1].forEach((s) => {
      const sy = new Group();
      sy.add(cyl(0.034, 0.3, GLASS, 0, 0, 0), cyl(0.028, 0.16, s < 0 ? BLUE : M(0xe8ecf5, { roughness: 0.4 }), 0, -0.06, 0), cyl(0.03, 0.02, RUBBER, 0, 0.03, 0), cyl(0.006, 0.2, STEEL, 0, 0.14, 0, 0.006, 10), cyl(0.04, 0.012, DARK, 0, 0.245, 0), cyl(0.045, 0.012, DARK, 0, 0.152, 0));
      sy.add(cyl(0.005, 0.07, STEEL, 0, -0.185, 0, 0.012, 12));
      sy.position.set(hx + s * 0.075, 0.82, hz + 0.09); sy.rotation.z = s * 0.2; g.add(sy);
    });
    // the printed phantom: layers that fade from white to blue
    for (let i = 0; i < 12; i += 1) { const k = i / 11; const col = (Math.round(230 - 183 * k) << 16) | (Math.round(234 - 127 * k) << 8) | Math.round(243 - 9 * k); g.add(cyl(0.16 - i * 0.004, 0.0225, M(col, { roughness: 0.35 }), hx, 0.366 + i * 0.022, hz + 0.09, 0.16 - (i + 1) * 0.004)); }
    // UV lamp with a glowing face
    g.add(rbox(0.3, 0.06, 0.14, 0.014, DARK, -0.33, 1.02, 0.07), rbox(0.26, 0.01, 0.1, 0.003, GLOW, -0.33, 0.987, 0.07));
    // control box with a small screen
    g.add(rbox(0.3, 0.16, 0.06, 0.014, DARK, 0.3, 0.17, D + 0.05), rbox(0.14, 0.08, 0.01, 0.003, GLOW, 0.25, 0.18, D + 0.082), cyl(0.022, 0.03, METAL, 0.39, 0.18, D + 0.09).rotateX(Math.PI / 2));
    floor.add(shadow(1.25, 1.1)); return { eye: [3.6, 2.4, 4.6], look: [0, 0.62, 0] };
  },
  // A louvred shutter panel in its frame, with the tilt rod and the motor that drives it.
  async shutter(g, floor) {
    const w = 1.1, h = 1.5, t = 0.085, d = 0.11;
    g.add(rbox(t, h, d, 0.014, WHITE, -w / 2, h / 2 + 0.03, 0), rbox(t, h, d, 0.014, WHITE, w / 2, h / 2 + 0.03, 0), rbox(w + t, t * 1.3, d, 0.014, WHITE, 0, h, 0), rbox(w + t, t * 1.3, d, 0.014, WHITE, 0, 0.085, 0));
    g.add(rbox(w + 0.3, 0.03, 0.2, 0.012, DARK, 0, 0.015, 0));
    const slats = 11;
    for (let i = 0; i < slats; i += 1) {
      const y = 0.22 + i * ((h - 0.34) / (slats - 1));
      const l = rbox(w - t - 0.015, 0.014, 0.125, 0.007, i === 4 ? BLUE : DARK, 0, y, 0); l.rotation.x = -0.7; g.add(l);
      g.add(rod(0.006, w - t + 0.03, STEEL, 'x', 0, y, 0));
      g.add(rbox(0.016, 0.022, 0.016, 0.004, METAL, 0.26, y + 0.035, 0.048));
    }
    g.add(rbox(0.016, h - 0.42, 0.012, 0.005, METAL, 0.26, h / 2 + 0.06, 0.062));
    // motor housing, gear and a cable down to the sill
    g.add(rbox(0.13, 0.26, 0.12, 0.02, CARBON, w / 2 + 0.1, 0.52, 0.0), rod(0.045, 0.02, METAL, 'z', w / 2 + 0.1, 0.56, 0.07), rod(0.016, 0.03, BLUE, 'z', w / 2 + 0.1, 0.56, 0.085), rbox(0.03, 0.012, 0.012, 0.004, GLOW, w / 2 + 0.1, 0.44, 0.061));
    g.add(cyl(0.008, 0.37, RUBBER, w / 2 + 0.1, 0.2, 0.0, 0.008, 10));
    floor.add(shadow(1.1, 0.7)); return { eye: [2.3, 1.5, 4.3], look: [0, 0.76, 0] };
  },
  // A phone showing the Coddle app.
  async phone(g, floor) {
    const t = await screenTex('assets/coddle-poster.jpg', 2.1, 0, 0.1);
    const p = new Group();
    p.add(rbox(0.64, 1.32, 0.062, 0.031, CARBON), rbox(0.655, 1.2, 0.03, 0.014, METAL));
    p.add(at(screen(0.59, 1.24, t), 0, 0, 0.0318));
    p.add(rbox(0.012, 0.16, 0.022, 0.005, METAL, 0.326, 0.2, 0), rbox(0.012, 0.09, 0.022, 0.005, METAL, -0.326, 0.3, 0), rbox(0.012, 0.09, 0.022, 0.005, METAL, -0.326, 0.17, 0));
    // camera bump on the back
    p.add(rbox(0.26, 0.26, 0.02, 0.01, DARK, -0.15, 0.48, -0.036));
    [[-0.2, 0.53], [-0.1, 0.43]].forEach(([x, y]) => p.add(rod(0.045, 0.012, RUBBER, 'z', x, y, -0.05), rod(0.026, 0.014, M(0x1a2c66, { roughness: 0.1, metalness: 0.6 }), 'z', x, y, -0.051)));
    p.position.y = 0.74; p.rotation.set(-0.16, -0.38, 0.05); g.add(p);
    // a small stand so it is not floating
    g.add(rbox(0.3, 0.03, 0.26, 0.012, DARK, 0.02, 0.015, -0.06), at(rbox(0.05, 0.36, 0.03, 0.01, DARK), 0.04, 0.2, -0.13).rotateX(0.35));
    floor.add(shadow(0.75, 0.45, 0, 0.26)); return { eye: [0.9, 1.05, 3.9], look: [0, 0.7, 0] };
  },
  // A laptop showing Lock-In.
  async laptop(g, floor) {
    const t = await screenTex('assets/lockin-career.jpg', 0.625, 0, 0.02);
    g.add(rbox(1.5, 0.05, 1.0, 0.022, CARBON, 0, 0.03, 0));
    const deck = new Mesh(new PlaneGeometry(1.3, 0.5), new MeshBasicMaterial({ map: keysTex(), toneMapped: false }));
    deck.rotation.x = -Math.PI / 2; deck.position.set(0, 0.0556, -0.15); g.add(deck);
    g.add(rbox(0.5, 0.004, 0.3, 0.002, M(0x23262e, { roughness: 0.25, metalness: 0.3 }), 0, 0.0545, 0.3));
    [0.45, -0.45].forEach((x) => g.add(cyl(0.03, 0.008, RUBBER, x, 0.004, 0.4), cyl(0.03, 0.008, RUBBER, x, 0.004, -0.4)));
    g.add(rod(0.022, 1.1, DARK, 'x', 0, 0.055, -0.49));
    const lid = new Group(); lid.position.set(0, 0.055, -0.49); lid.rotation.x = -0.3;
    lid.add(rbox(1.5, 0.98, 0.026, 0.013, CARBON, 0, 0.5, 0), at(screen(1.42, 0.8875, t), 0, 0.505, 0.0135), rod(0.007, 0.004, M(0x1a2c66, { roughness: 0.1 }), 'z', 0, 0.965, 0.0135));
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
