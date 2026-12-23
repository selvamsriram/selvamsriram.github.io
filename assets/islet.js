/* An islet made of brush strokes.

   Every stroke lives in 3D: it has a place, a surface direction, a colour and
   the sunlight it receives from eight sides. Nothing else is drawn; there is no
   mesh underneath. Strokes are stored in the order a painter would lay them, so
   "paint 51.2% of it" is simply "draw the first 51.2% of the list". */

const ROCK = 0, FIR = 1, GRASS = 2, LEAF = 3, WOOD = 4, WATER = 5, GLINT = 6;
const BYTES = 20, TEXELS = 5, ROW = 400;   // strokes per texture row

const VS = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
in vec2 corner; in uint aId;
uniform sampler2D strokes;
uniform vec3 eye, right, up, fwd;
uniform vec2 lens;               // projection scale x, y
uniform vec2 shift;
uniform float laid, total, soft, time, sun, night, live, el;
out vec2 st; out vec3 tint; out float alpha, seed;

float hash(float n){ return fract(sin(n * 12.9898) * 43758.5453); }
float edgeAt(float a){ return (3.42 + .30 * sin(a * 3. + 1.) + .22 * sin(a * 7. + 2.6) + .10 * sin(a * 17.)); }

void main(){
  bool mirror = aId >= 1000000u;
  uint id = mirror ? aId - 1000000u : aId;
  ivec2 at = ivec2(int(id % ${ROW}u) * ${TEXELS}, int(id / ${ROW}u));
  vec4 a = texelFetch(strokes, at, 0), n4 = texelFetch(strokes, at + ivec2(1, 0), 0),
       t4 = texelFetch(strokes, at + ivec2(2, 0), 0), l0 = texelFetch(strokes, at + ivec2(3, 0), 0), l1 = texelFetch(strokes, at + ivec2(4, 0), 0);
  vec3 p = a.xyz, n = n4.xyz, t = t4.xyz;
  int form = int(a.w), kind = form & 7, layer = (form >> 3) & 3;
  float ao = float((form >> 5) & 7) / 7.;
  uint ca = uint(n4.w); vec3 c = vec3(float(ca & 255u), float((ca >> 8) & 255u), float((ca >> 16) & 255u)) / 255.;
  float len = floor(t4.w / 256.) / 255., wid = mod(t4.w, 256.) / 255.; len *= len * 1.8; wid *= wid * .8;
  seed = hash(float(id) * .317 + 1.7);
  float down = clamp((laid * total - float(id)) / soft, 0., 1.);
  alpha = 1.;

  // the wind only reaches what bends
  if (kind == ${FIR} || kind == ${GRASS} || kind == ${LEAF}) {
    float h = max(p.y - .35, 0.), g = sin(time * .7 + p.x * 1.3) * .6 + sin(time * 1.7 + p.x * 4. + seed * 3.) * .4;
    p.x += live * g * (kind == ${FIR} ? .0065 * h * h : .006);
  }
  float lit;
  { float s = mod(sun, 8.), f = fract(s); int i = int(s) & 7, j = (i + 1) & 7;
    lit = mix(i < 4 ? l0[i] : l1[i - 4], j < 4 ? l0[j] : l1[j - 4], f); }

  vec3 q = mirror ? vec3(p.x, -p.y, p.z) : p, m = mirror ? vec3(n.x, -n.y, n.z) : n, d = mirror ? vec3(t.x, -t.y, t.z) : t;
  vec3 view = normalize(eye - q);
  vec2 dir, size; float flatness = 0.;
  bool water = kind == ${WATER} || kind == ${GLINT};
  if (water) {
    q += right * live * .020 * sin(time * .5 + seed * 6.3 + q.z * 5.);
    float depth = dot(q.xz, normalize(fwd.xz)), side = dot(q, right);
    if (depth > 2.35 + .5 * sin(side * 2.3 + 1.) * sin(side * 5.1) + .5 * seed) down = 0.;   // leave the far shore open
    if (depth < -3.0 - .30 * sin(side * 1.9) - .35 * seed) down = 0.;
    dir = vec2(1., 0.); size = vec2(len, wid * (.10 + sin(el)));
    float w = .5 + .5 * sin(time * (.4 + seed * .7) + seed * 80.);
    if (kind == ${GLINT}) alpha = pow(w, 3.) * .8;
  } else {
    vec3 b = cross(m, d);
    vec2 u = vec2(dot(d, right), dot(d, up)), v = vec2(dot(b, right), dot(b, up));
    float lu = length(u);
    dir = lu > .02 ? u / lu : vec2(1., 0.);
    size = vec2(len * max(lu, kind == ${ROCK} ? .34 : .45), wid * (kind == ${ROCK} ? max(length(v), .34) : 1.));
    if (kind == ${ROCK}) { float f = dot(m, view); if (f < -.04) down = 0.; size *= smoothstep(-.10, .16, f) * .5 + .5; }
  }
  vec3 rel = q - eye;

  // light
  c = pow(c, vec3(2.2));
  vec3 sunC = mix(vec3(3.05, 2.42, 1.62), vec3(.26, .38, .62), night);
  vec3 skyC = mix(vec3(.42, .55, .78), vec3(.030, .052, .098), night) * (.62 + .38 * n.y);
  vec3 bounce = mix(vec3(.20, .23, .20), vec3(.010, .018, .028), night) * (1. - n.y) * .5;
  float back = 0.;
  if (kind == ${FIR} || kind == ${LEAF} || kind == ${GRASS}) back = .10 * ao;    // light through leaves
  vec3 col = c * (sunC * (lit + back) + (skyC + bounce) * (.14 + .86 * ao));

  if (water) {
    float far = clamp(dot(q, -normalize(vec3(fwd.x, 0., fwd.z))) * -.16 + .45, 0., 1.);
    vec3 sky = mix(vec3(.66, .77, .80), vec3(.045, .080, .125), night);
    vec3 base = c * mix(vec3(1.18, 1.22, 1.22), vec3(.070, .105, .150), night);
    col = mix(base, sky, .06 + .50 * far * far + (layer == 3 ? .12 : .26) * (seed - .5) * (.4 + far));
    col *= .80 + .20 * lit;
    if (kind == ${GLINT}) { col = mix(vec3(.93, .97, .96), vec3(.50, .64, .86), night); alpha *= mix(1., .55, night); }
  }
  if (mirror) {                                        // what the lake makes of it
    float k = eye.y / (eye.y - q.y); vec3 w = eye + rel * k; float r = length(w.xz), e = edgeAt(atan(w.z, w.x));
    if (r > e - .35 - .5 * seed || dot(w.xz, normalize(fwd.xz)) < -3.25) down = 0.;
    float deep = p.y;
    q += right * (.012 + .030 * deep) * (sin(w.z * 21. + time * 1.1 * live + seed * 1.5) + .6 * sin(w.z * 47. - time * 1.7 * live));
    rel = q - eye;
    dir = normalize(mix(dir * sign(dir.x + .0001), vec2(1., 0.), .86));
    size = vec2(max(size.x, size.y) * (1.05 + .5 * seed), max(min(size.x, size.y) * 1.15, .020));
    vec3 lake = mix(vec3(.105, .205, .225), vec3(.008, .018, .030), night);
    col = mix(col * vec3(.66, .78, .80), lake, .30 + .10 * deep);
    alpha = .86 - .16 * deep;
  }

  float z = dot(rel, fwd);
  vec2 c0 = vec2(dot(rel, right), dot(rel, up)) / z;
  size = size / z * .5;
  float u = corner.x, along = -1. + (u + 1.) * down;     // strokes are pulled, not faded in
  float bend = (hash(seed * 91.) - .5) * (kind == ${ROCK} || water ? .10 : .32);
  float taper = kind == ${GRASS} ? mix(1., .25, u * .5 + .5) : kind == ${FIR} ? mix(1., .55, u * .5 + .5) : 1.;
  vec2 nor = vec2(-dir.y, dir.x);
  c0 += dir * along * size.x + nor * (corner.y * size.y * taper + bend * size.x * (along * along - .33));
  col = 1. - exp(-col * mix(1.28, 1.9, night));
  tint = pow(col, vec3(1. / 2.2));
  float grey = dot(tint, vec3(.3, .59, .11));
  tint = clamp(mix(vec3(grey), tint, 1.14), 0., 1.);
  st = vec2(u, corner.y);
  gl_Position = down <= 0. || alpha < .02 ? vec4(9., 9., 9., 1.) : vec4(c0 * lens + shift, 0., 1.);
}`;

const FS = `#version 300 es
precision mediump float;
in vec2 st; in vec3 tint; in float alpha, seed; out vec4 o;
uniform sampler2D bristle;
void main(){
  float v = st.y * .5 + .5, u = st.x * .5 + .5;
  vec2 b = texture(bristle, vec2(u * .45 + seed * 7.13, v * .38 + seed * 3.71)).rg;
  float a = smoothstep(0., .08 + .12 * b.r, u) * smoothstep(0., .12 + .36 * b.r, 1. - u)
          * (1. - smoothstep(.74, 1., abs(st.y) + (b.r - .5) * .36));
  a *= mix(1., smoothstep(.10, .46, b.r + .55 * (1. - u)), .8) * alpha;
  if (a < .015) discard;
  vec3 c = tint * (1. + (b.r - .5) * .15 + (b.g - .5) * .12);
  o = vec4(clamp(c, 0., 1.) * a, a);
}`;

const makeProgram = (gl) => {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  return program;
};

// Bristle tracks: noise stretched along the stroke.
const bristles = () => {
  const w = 256, h = 128, out = new Uint8Array(w * h * 2);
  let s = 7;
  const random = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let channel = 0; channel < 2; channel++) {
    const sum = new Float32Array(w * h);
    for (const [cx, cy, gain] of [[4, 64, .5], [8, 32, .3], [32, 128, .2]]) {
      const grid = Float32Array.from({ length: cx * cy }, random);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const fx = x / w * cx, fy = y / h * cy, X = Math.floor(fx), Y = Math.floor(fy);
        const u = (fx - X) ** 2 * (3 - 2 * (fx - X)), v = (fy - Y) ** 2 * (3 - 2 * (fy - Y));
        const at = (i, j) => grid[((Y + j) % cy) * cx + (X + i) % cx];
        sum[y * w + x] += gain * ((at(0, 0) * (1 - u) + at(1, 0) * u) * (1 - v) + (at(0, 1) * (1 - u) + at(1, 1) * u) * v);
      }
    }
    for (let i = 0; i < w * h; i++) out[i * 2 + channel] = Math.max(0, Math.min(255, ((sum[i] - .5) * 1.7 + .5) * 255));
  }
  return { w, h, out };
};

const unfold = (x, y) => {                 // octahedral direction
  x = x / 127.5 - 1; y = y / 127.5 - 1;
  let z = 1 - Math.abs(x) - Math.abs(y);
  if (z < 0) [x, y] = [(1 - Math.abs(y)) * (x < 0 ? -1 : 1), (1 - Math.abs(x)) * (y < 0 ? -1 : 1)];
  const l = Math.hypot(x, y, z) || 1;
  return [x / l, y / l, z / l];
};

export async function islet(canvas, { src, recall = .512, night = false, still = false, yaw = 0, onlost } = {}) {
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'low-power' });
  if (!gl) throw new Error('WebGL2 is unavailable');
  const response = await fetch(src);
  if (!response.ok) throw new Error(`Could not load the strokes: ${response.status}`);
  const buffer = await response.arrayBuffer(), view = new DataView(buffer), count = Math.floor(buffer.byteLength / BYTES);

  const rows = Math.ceil(count / ROW), data = new Float32Array(rows * ROW * TEXELS * 4);
  const pos = new Float32Array(count * 3), kinds = new Uint8Array(count), layers = new Uint8Array(count);
  for (let i = 0; i < count; i++) {
    const b = i * BYTES, o = i * TEXELS * 4, u = (k) => view.getUint8(b + k);
    for (let k = 0; k < 3; k++) data[o + k] = pos[i * 3 + k] = view.getInt16(b + k * 2, true) / 8192;
    const form = u(15);
    kinds[i] = form & 7; layers[i] = (form >> 3) & 3;
    data[o + 3] = form;
    data.set(unfold(u(6), u(7)), o + 4); data[o + 7] = u(10) + u(11) * 256 + u(12) * 65536;
    data.set(unfold(u(8), u(9)), o + 8); data[o + 11] = u(13) * 256 + u(14);
    for (let k = 0; k < 4; k++) { data[o + 12 + k * 2] = (u(16 + k) & 15) / 15; data[o + 13 + k * 2] = (u(16 + k) >> 4) / 15; }
  }

  const program = makeProgram(gl);
  gl.useProgram(program);
  const at = {};
  for (let i = 0; i < gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS); i++) { const { name } = gl.getActiveUniform(program, i); at[name] = gl.getUniformLocation(program, name); }
  const texture = (unit, internal, w, h, format, type, pixels, filter, wrap) => {
    gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, internal, w, h, 0, format, type, pixels);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, filter);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, wrap);
  };
  texture(0, gl.RGBA32F, ROW * TEXELS, rows, gl.RGBA, gl.FLOAT, data, gl.NEAREST, gl.CLAMP_TO_EDGE);
  const b = bristles();
  texture(1, gl.RG8, b.w, b.h, gl.RG, gl.UNSIGNED_BYTE, b.out, gl.LINEAR, gl.REPEAT);
  gl.uniform1i(at.strokes, 0); gl.uniform1i(at.bristle, 1);

  const cornerAt = gl.getAttribLocation(program, 'corner'), idAt = gl.getAttribLocation(program, 'aId');
  const strip = []; for (let i = 0; i <= 4; i++) strip.push(i / 2 - 1, -1, i / 2 - 1, 1);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(strip), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(cornerAt); gl.vertexAttribPointer(cornerAt, 2, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.enableVertexAttribArray(idAt); gl.vertexAttribDivisor(idAt, 1); gl.vertexAttribIPointer(idAt, 1, gl.UNSIGNED_INT, 0, 0);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  // Back to front, in three passes: the lake, what it reflects, then the islet.
  const BUCKETS = 8192, order = new Uint32Array(count * 2), keys = new Uint16Array(count), tally = new Uint32Array(BUCKETS + 1);
  let drawn = 0;
  const eye = [0, 0, 0], right = [0, 0, 0], up = [0, 0, 0], fwd = [0, 0, 0];
  const DISTANCE = 11, target = [0, .84, 0];
  const aim = (a, e) => {
    const ce = Math.cos(e), se = Math.sin(e), ca = Math.cos(a), sa = Math.sin(a);
    fwd[0] = -sa * ce; fwd[1] = -se; fwd[2] = -ca * ce;
    right[0] = ca; right[1] = 0; right[2] = -sa;
    up[0] = -sa * se; up[1] = ce; up[2] = -ca * se;
    for (let k = 0; k < 3; k++) eye[k] = target[k] - fwd[k] * DISTANCE;
  };
  const sort = () => {
    const pass = (pick, depth, flag, start) => {
      tally.fill(0);
      for (let i = 0; i < count; i++) if (pick(i)) { const k = keys[i] = Math.max(0, Math.min(BUCKETS - 1, (1 - depth(i)) * BUCKETS | 0)); tally[k + 1]++; }
      for (let k = 0; k < BUCKETS; k++) tally[k + 1] += tally[k];
      const n = tally[BUCKETS];
      for (let i = 0; i < count; i++) if (pick(i)) order[start + tally[keys[i]]++] = i + flag;
      return start + n;
    };
    const near = (i, flip) => pos[i * 3] * fwd[0] + flip * pos[i * 3 + 1] * fwd[1] + pos[i * 3 + 2] * fwd[2];
    let n = pass((i) => kinds[i] === WATER, (i) => (near(i, 1) + 4.2 + (3 - layers[i]) * 8.4) / 33.6, 0, 0);
    n = pass((i) => kinds[i] < WATER && (layers[i] < 3 || i % 2), (i) => (near(i, -1) + 3.5 - layers[i] * .05) / 7, 1000000, n);
    n = pass((i) => kinds[i] === GLINT, (i) => (near(i, 1) + 4.2) / 8.4, 0, n);
    drawn = pass((i) => kinds[i] < WATER, (i) => (near(i, 1) + 3.5 - layers[i] * .055) / 7, 0, n);
    gl.bufferData(gl.ARRAY_BUFFER, order.subarray(0, drawn), gl.DYNAMIC_DRAW);
  };

  const state = { yaw, turn: yaw, el: .235, laid: 0, recall, night: night ? 1 : 0, nightTo: night ? 1 : 0, sun: 6.2, sunTo: 6.2 };
  let quality = 1, pace = .033;
  let sortedYaw = NaN, sortedEl = NaN;
  const resize = () => {
    const ratio = Math.min(devicePixelRatio || 1, 2) * quality, w = Math.round(canvas.clientWidth * ratio), h = Math.round(canvas.clientHeight * ratio);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    return [w, h];
  };
  const draw = (time) => {
    const [w, h] = resize();
    if (!w || !h) return;
    aim(state.yaw, state.el);
    if (Math.abs(state.yaw - sortedYaw) > .012 || Math.abs(state.el - sortedEl) > .012 || !drawn) { sort(); sortedYaw = state.yaw; sortedEl = state.el; }
    const halfW = (canvas.clientWidth < 760 ? 3.4 : 3.95) / DISTANCE, halfH = 2.22 / DISTANCE, fit = Math.min(w / halfW, h / halfH);
    gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform3fv(at.eye, eye); gl.uniform3fv(at.right, right); gl.uniform3fv(at.up, up); gl.uniform3fv(at.fwd, fwd);
    gl.uniform2f(at.lens, fit / w, fit / h); gl.uniform2f(at.shift, 0, 0);
    gl.uniform1f(at.laid, state.laid); gl.uniform1f(at.total, count); gl.uniform1f(at.soft, Math.max(1, Math.min(420, Math.abs(state.recall - state.laid) * count)));   // at rest, every stroke is finished
    gl.uniform1f(at.time, time); gl.uniform1f(at.sun, ((state.sun % 8) + 8) % 8); gl.uniform1f(at.night, state.night);
    gl.uniform1f(at.live, still ? 0 : 1); gl.uniform1f(at.el, state.el);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, strip.length / 2, drawn);
  };

  let frame = 0, last = 0, visible = true, spin = 0, clock = 0, opening = null, passed = null, dead = false;
  const tick = (now) => {
    frame = 0;
    if (dead || !visible || document.hidden) { last = 0; return; }
    if (last && now - last < 30) { frame = requestAnimationFrame(tick); return; }   // painters are not fast
    const dt = last ? Math.min(.1, (now - last) / 1000) : .033;
    last = now; clock += dt;
    pace += (dt - pace) * .06;                            // too much for this device: use a smaller canvas
    if (pace > .055 && quality > .5) { quality *= .75; pace = .033; }
    if (opening !== null) {                               // the first time, it is painted in front of you
      opening = Math.min(1, opening + dt / 5.2);
      state.laid = state.recall * (1 - (1 - opening) ** 2.1);
      passed?.(state.laid);
      if (opening === 1) opening = null;
    } else state.laid += (state.recall - state.laid) * (1 - Math.exp(-dt * 2.6));
    state.turn += spin * dt; spin *= Math.exp(-dt * 3.2);
    state.yaw = state.turn + .09 * Math.sin(clock * .11);
    state.night += (state.nightTo - state.night) * (1 - Math.exp(-dt * 3.4));
    state.sun += (state.sunTo - state.sun) * (1 - Math.exp(-dt * 2.2));
    draw(clock);
    frame = requestAnimationFrame(tick);
  };
  const wake = () => { if (!frame && !still) frame = requestAnimationFrame(tick); };
  const now = () => { state.laid = state.recall; state.night = state.nightTo; state.sun = state.sunTo; state.yaw = state.turn; draw(0); };

  canvas.addEventListener('webglcontextlost', () => { dead = true; onlost?.(new Error('The graphics context was lost')); });
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; if (visible) wake(); }).observe(canvas);
  new ResizeObserver(() => { if (still) now(); else wake(); }).observe(canvas);
  document.addEventListener('visibilitychange', wake);

  return {
    canvas, state, draw, count,
    recall(share, { opening: first = false, onpass } = {}) {
      state.recall = share;
      if (first && !still) { opening = 0; passed = onpass; } else if (opening !== null) opening = null;
      if (still) now(); else wake();
    },
    night(on) { state.nightTo = on ? 1 : 0; if (still) now(); else wake(); },
    light(x) { state.sunTo = 6.2 + (x - .5) * 1.7; if (!still) wake(); },
    turn(dx) { state.turn -= dx * 4; spin = spin * .6 - dx * 4 * 9; if (still) now(); else wake(); },
  };
}
