// The SO-101 arm on the home page: Eddi's own robot, built from the open-source SO-101 model
// (TheRobotStudio/SO-ARM100, Apache-2.0), follows the pointer and points at the hovered
// section of the menu. Inverse kinematics is a few steps of cyclic coordinate descent per
// frame, which also smooths the motion.

import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, MeshStandardMaterial, HemisphereLight,
  DirectionalLight, Vector3, Vector2, Quaternion, Euler, Raycaster, Plane, Box3, GLTFLoader,
} from './vendor/three-gltf.min.js';

const canvas = document.querySelector('canvas.arm');
const stage = document.querySelector('.stage');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

if (canvas && stage) start().catch(() => canvas.remove());

async function start() {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

  const scene = new Scene();
  const camera = new PerspectiveCamera(30, 1, 0.01, 10);
  scene.add(new HemisphereLight(0xffffff, 0xb8c6e6, 2.2));
  const key = new DirectionalLight(0xffffff, 2.4);
  key.position.set(0.6, 1.2, 0.9);
  scene.add(key);
  const rim = new DirectionalLight(0x9db8ff, 1.4);
  rim.position.set(-0.8, 0.6, -0.6);
  scene.add(rim);

  const base = './assets/arm/';
  const [gltf, joints] = await Promise.all([
    new GLTFLoader().loadAsync(base + 'so101.glb'),
    fetch(base + 'so101-joints.json').then((r) => r.json()),
  ]);

  const mats = {
    printed: new MeshStandardMaterial({ color: 0xe8ebf1, roughness: 0.5, metalness: 0.02 }),
    servo: new MeshStandardMaterial({ color: 0x1f2329, roughness: 0.45, metalness: 0.1 }),
    jaw: new MeshStandardMaterial({ color: 0x2f6bea, roughness: 0.5, metalness: 0.02 }),
  };

  // One group per URDF link, holding that link's meshes in the link frame.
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

  // Joints: parent link -> fixed origin -> rotation about local z -> child link.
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
  const turntable = new Group();     // turn the arm so that its zero pose reaches toward the viewer
  turntable.rotation.y = -Math.PI / 2;
  turntable.add(robot);
  scene.add(turntable);

  const tip = linkOf('gripper_frame_link');
  const set = (name, q) => {
    const j = J[name];
    j.q = Math.min(j.upper, Math.max(j.lower, q));
    j.turn.rotation.z = j.q;
  };

  // A friendly starting pose.
  set('shoulder_lift', -0.9);
  set('elbow_flex', 0.9);
  set('wrist_flex', 0.6);
  set('gripper', 0.3);
  scene.updateMatrixWorld(true);

  // Frame the camera on the arm's base, so the base sits in the middle of its tile.
  const baseAt = linkOf('shoulder_link').getWorldPosition(new Vector3());
  const lookAt = new Vector3(baseAt.x, baseAt.y + 0.11, baseAt.z + 0.06);
  camera.position.set(lookAt.x + 0.32, lookAt.y + 0.36, lookAt.z + 0.78);
  camera.lookAt(lookAt);

  const resize = () => {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  resize();
  window.addEventListener('resize', resize);

  // Pointer -> a 3D target on a plane facing the camera, in front of the arm.
  const ray = new Raycaster();
  const ndc = new Vector2();
  const facing = new Vector3();
  const plane = new Plane();
  const target = new Vector3();
  const wanted = new Vector3();
  const shoulder = new Vector3();
  let pointer = null;
  let lastMove = 0;

  const aimAt = (clientX, clientY) => {
    const r = canvas.getBoundingClientRect();
    ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    pointer = ndc.clone();
    lastMove = performance.now();
  };

  window.addEventListener('pointermove', (e) => aimAt(e.clientX, e.clientY), { passive: true });

  // The menu tells the arm which tile is hovered (see home.js).
  let pointing = false;
  stage.addEventListener('menu:aim', (e) => {
    if (e.detail) {
      aimAt(e.detail.x, e.detail.y);
      pointing = true;
    } else {
      pointing = false;
    }
  });

  const updateTarget = (t) => {
    let p = pointer;
    if (!p || t - lastMove > 4000) {
      if (reduced) p = new Vector2(0.25, 0.1);
      else p = new Vector2(Math.sin(t / 2600) * 0.7, Math.sin(t / 1900) * 0.35 + 0.05);
    }
    camera.getWorldDirection(facing);
    linkOf('shoulder_link').getWorldPosition(shoulder);
    const anchor = shoulder.clone().addScaledVector(facing, -0.12);
    plane.setFromNormalAndCoplanarPoint(facing.clone().negate(), anchor);
    ray.setFromCamera(p, camera);
    if (ray.ray.intersectPlane(plane, wanted)) {
      // Keep the target within reach, so the arm points instead of over-stretching.
      const off = wanted.clone().sub(shoulder);
      const reach = 0.21;
      if (off.length() > reach) off.setLength(reach);
      if (off.y < -0.05) off.y = -0.05;
      wanted.copy(shoulder).add(off);
    }
    target.lerp(wanted, 0.12);
  };

  // Cyclic coordinate descent over the four main joints.
  const chain = ['wrist_flex', 'elbow_flex', 'shoulder_lift', 'shoulder_pan'];
  const jointPos = new Vector3();
  const tipPos = new Vector3();
  const axis = new Vector3();
  const toTip = new Vector3();
  const toTarget = new Vector3();
  const q = new Quaternion();

  const solve = () => {
    for (let it = 0; it < 2; it += 1) {
      chain.forEach((name) => {
        const j = J[name];
        scene.updateMatrixWorld(true);
        j.turn.getWorldPosition(jointPos);
        tip.getWorldPosition(tipPos);
        j.turn.getWorldQuaternion(q);
        axis.set(0, 0, 1).applyQuaternion(q).normalize();
        toTip.subVectors(tipPos, jointPos).projectOnPlane(axis);
        toTarget.subVectors(target, jointPos).projectOnPlane(axis);
        if (toTip.lengthSq() < 1e-8 || toTarget.lengthSq() < 1e-8) return;
        let angle = toTip.angleTo(toTarget);
        const sign = Math.sign(axis.dot(toTip.clone().cross(toTarget)));
        angle = Math.min(angle, 0.25) * sign * 0.5;
        set(name, j.q + angle);
      });
    }
  };

  let visible = true;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(canvas);

  // Debug hook for checking poses: ?pose=pan,lift,elbow,wrist freezes the arm.
  const fixed = new URLSearchParams(location.search).get('pose');
  if (fixed) {
    const [a, b, c, d] = fixed.split(',').map(Number);
    set('shoulder_pan', a); set('shoulder_lift', b); set('elbow_flex', c); set('wrist_flex', d);
    renderer.render(scene, camera);
    stage.classList.add('arm-ready');
    return;
  }

  let jaw = 0.3;
  const frame = (t) => {
    if (visible && !document.hidden) {
      updateTarget(t);
      solve();
      jaw += ((pointing ? 1.2 : 0.25) - jaw) * 0.15;
      set('gripper', jaw);
      set('wrist_roll', J.wrist_roll.q + (Math.sin(t / 3000) * 0.3 - J.wrist_roll.q) * 0.05);
      renderer.render(scene, camera);
    }
    requestAnimationFrame(frame);
  };
  target.copy(tip.getWorldPosition(new Vector3()));
  requestAnimationFrame(frame);
  stage.classList.add('arm-ready');
}
