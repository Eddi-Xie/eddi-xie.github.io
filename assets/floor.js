// Skills page background: a grid floor like the home page's, with the web standing upright
// on it, as if drawn on the Skills screen's glass. The floor runs back behind the web to a
// soft horizon. Zooming and panning the web move this camera too, so the floor shifts in
// true perspective (near lines faster than far ones).
//
// The world is in the web's own drawing units: the web is the plane z = 0, its centre at the
// origin, y up. The home page builds the same floor behind its Skills screen, scaled to the
// glass (see skFloor in scene.js), so stepping into that screen ends on this view.
(() => {
  if (window.top !== window) return;                    // the home page's hidden copy
  if (!window.matchMedia('(min-width: 861px)').matches) return;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const canvas = document.createElement('canvas');
  canvas.className = 'floor';
  canvas.setAttribute('aria-hidden', 'true');
  const gl = canvas.getContext('webgl2', { antialias: false, premultipliedAlpha: true });
  if (!gl) return;
  document.body.prepend(canvas);

  const F = 360;                                        // the floor, below the web's centre
  const HALF = Math.tan((32 * Math.PI) / 360);          // the home camera's field of view
  let carried = null;
  try { carried = JSON.parse(sessionStorage.getItem('skills-floor') || 'null'); sessionStorage.removeItem('skills-floor'); } catch (err) { /* private mode */ }

  const vert = `#version 300 es
    in vec2 p;
    void main() { gl_Position = vec4(p, 0.0, 1.0); }`;
  // The pattern is SKILLS_FLOOR in scene.js: keep the two in step.
  const frag = `#version 300 es
    precision highp float;
    uniform vec3 cam;      // camera, in drawing units
    uniform vec2 size;     // window, CSS pixels
    uniform float dpr;
    uniform float focal;   // CSS pixels
    uniform float time;
    out vec4 outColor;
    float lines(vec2 p, float cell) {
      vec2 q = p / cell;
      vec2 g = abs(fract(q - 0.5) - 0.5) / fwidth(q);
      return 1.0 - min(min(g.x, g.y), 1.0);
    }
    void main() {
      vec2 px = vec2(gl_FragCoord.x, size.y * dpr - gl_FragCoord.y) / dpr;
      vec3 dir = vec3((px.x - size.x * 0.5) / focal, (size.y * 0.5 - px.y) / focal, -1.0);
      if (dir.y > -0.0002) discard;
      vec2 p = (cam + dir * ((cam.y + ${F}.0) / -dir.y)).xz;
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
    float ink = min((minor * 0.2 * lm + major * 0.38 * lM + dotv * 0.5 * lm) * fade, 1.0);
      // The home floor's blue, already encoded for the screen.
      outColor = vec4(vec3(0.189, 0.412, 0.916) * ink, ink);
    }`;
  const shader = (type, src) => { const sh = gl.createShader(type); gl.shaderSource(sh, src); gl.compileShader(sh); return sh; };
  const prog = gl.createProgram();
  gl.attachShader(prog, shader(gl.VERTEX_SHADER, vert));
  gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, frag));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { canvas.remove(); return; }
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const at = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(at);
  gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
  const U = {};
  ['cam', 'size', 'dpr', 'focal', 'time'].forEach((n) => { U[n] = gl.getUniformLocation(prog, n); });

  let dpr = 1;
  const resize = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(window.innerWidth * dpr);
    canvas.height = Math.round(window.innerHeight * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
  };
  resize();
  window.addEventListener('resize', resize);

  let t = carried ? carried.t : 0;
  let prev = performance.now();
  const draw = () => {
    const v = window.skillsView();
    const W = window.innerWidth;
    const H = window.innerHeight;
    // The camera looks square-on at the web, at the drawing point in the window's middle,
    // from as far back as makes one drawing unit v.s pixels.
    gl.uniform3f(U.cam, v.x + (W / 2 - v.cx) / v.s, -(v.y + (H / 2 - v.cy) / v.s), H / 2 / (HALF * v.s));
    gl.uniform2f(U.size, W, H);
    gl.uniform1f(U.dpr, dpr);
    gl.uniform1f(U.focal, H / 2 / HALF);
    gl.uniform1f(U.time, reduced ? 0 : t);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const frame = (now) => {
    t += Math.min(0.05, (now - prev) / 1000);
    prev = now;
    if (!document.hidden) draw();
    requestAnimationFrame(frame);
  };
  if (!window.skillsView) { canvas.remove(); return; }
  draw();
  requestAnimationFrame(frame);
})();
