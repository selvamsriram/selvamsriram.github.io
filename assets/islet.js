/* An islet made of brush strokes.

   Every stroke lives in 3D: it has a place, a surface direction, a colour and
   the sunlight it receives. Nothing else is drawn; there is no mesh underneath.

   The file holds two pictures of the same place. One is the original. The other
   is what a model might make up. "Recall 51.2%" means the first 51.2% of the
   original's strokes, and the invented picture wherever those run out. */

const ROCK = 0, FIR = 1, GRASS = 2, LEAF = 3, WOOD = 4, WATER = 5, GLINT = 6, BOAT = 7, FISH = 8;
const FILLINGS = ['nothing', 'fish', 'boat'];         // what the invented picture puts in the water
const TEXELS = 2, ROW = 1024;                        // strokes per texture row
const STOPS = [0, .088, .352, .4, .512, 1], CODES = [0, 22, 90, 102, 131, 255];

const VS = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision highp usampler2D;
in vec2 corner; in uint aId;
uniform usampler2D strokes;
uniform vec3 eye, right, up, fwd;
uniform vec2 lens;               // projection scale x, y
uniform vec2 shift;
uniform float laid, total, soft, time, sun, night, live, el, show, lantern;
uniform vec3 filled;             // how much of the invented picture is there: all of it, its fish, its boat
uniform vec3 lamp;
uniform float shore[64];         // where the lake ends, all the way round
out vec2 st; out vec3 tint; out float alpha, seed, relief;

float hash(float n){ return fract(sin(n * 12.9898) * 43758.5453); }
vec3 unfold(vec2 e){ e = e * 2. - 1.; vec3 v = vec3(e, 1. - abs(e.x) - abs(e.y)); if (v.z < 0.) v.xy = (1. - abs(v.yx)) * vec2(v.x < 0. ? -1. : 1., v.y < 0. ? -1. : 1.); return normalize(v); }
float edgeAt(float a){ float k = mod(a / 6.2831853 * 64. + 64., 64.); int i = int(k); return max(3.15 + .2 * sin(a * 7. + 2.6), mix(shore[i], shore[(i + 1) & 63], fract(k))); }

void main(){
  bool mirror = aId >= 1000000u;
  uint id = mirror ? aId - 1000000u : aId;
  ivec2 at = ivec2(int(id % ${ROW}u) * ${TEXELS}, int(id / ${ROW}u));
  uvec4 a = texelFetch(strokes, at, 0), b0 = texelFetch(strokes, at + ivec2(1, 0), 0);
  vec3 p = vec3(float(a.x & 65535u), float(a.x >> 16), float(a.y & 65535u)) / 8192. - 4.;
  int kind = int(b0.z & 15u), member = int(b0.z >> 6), layer = int(a.y >> 19) & 3;
  float ao = float((a.y >> 21) & 7u) / 7.;
  vec4 dirs = vec4(a.z & 255u, (a.z >> 8) & 255u, (a.z >> 16) & 255u, a.z >> 24) / 255.; vec3 n = unfold(dirs.xy), t = unfold(dirs.zw);
  vec3 c = vec3(float(a.w & 255u), float((a.w >> 8) & 255u), float((a.w >> 16) & 255u)) / 255.;
  float rank = float(b0.x & 65535u) / 65535., len = float(b0.x >> 16) / 32768., wid = float(b0.y & 65535u) / 65535.;
  vec3 suns = vec3(float((b0.y >> 16) & 31u), float((b0.y >> 21) & 31u), float((b0.y >> 26) & 31u)) / 31.;
  seed = hash(float(id) * .317 + 1.7);
  bool made = float(id) >= total;
  float down = clamp((laid - rank) * total / soft + (rank == 0. ? 1. : 0.), 0., 1.);
  if (made) down = 1. - down;
  if (made && (kind == ${ROCK} || kind == ${GRASS})) down *= mix(1., smoothstep(.030, .046, rank - laid), show);   // a clean edge when lifted
  float pale = made ? show : 0.;
  if (made) { uint only = (b0.z >> 4) & 3u; float there = only == 0u ? filled.x : only == 1u ? min(filled.x, filled.y) : min(filled.x, filled.z); down = min(down, clamp(there * 1.7 - seed * .7, 0., 1.)); }
  alpha = 1.;

  // the wind only reaches what bends
  if (kind == ${FIR} || kind == ${GRASS} || kind == ${LEAF}) {
    float h = max(p.y - .35, 0.), g = sin(time * .7 + p.x * 1.3) * .6 + sin(time * 1.7 + p.x * 4. + seed * 3.) * .4;
    p.x += live * g * (kind == ${FIR} ? .0065 * h * h : .006);
  }
  if (kind == ${BOAT}) {                               // riding at its mooring
    float roll = live * (.020 * sin(time * .62) + .009 * sin(time * 1.31 + 1.));
    p.y += live * .008 * sin(time * .83 + .6); p.x += roll * p.y * .5; p.z += roll * p.y;
  }
  float s = clamp(sun, 0., 2.), lit = s < 1. ? mix(suns.x, suns.y, s) : mix(suns.y, suns.z, s - 1.);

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
  } else if (kind == ${FISH}) {                        // round and round, never in a hurry
    float k = float(member), u = p.y, beat = time * (4.2 + .5 * k) + k * 2.1, at = time * .125 + 5.35 - k * 2.09 + .16 * sin(time * .21 + k * 2.);
    vec2 home = vec2(2.04, 1.40), loop = vec2(.56, .60) * (1. - .09 * k);
    vec2 middle = home + loop * vec2(cos(at), sin(at)), way = normalize(loop * vec2(-sin(at), cos(at))), side = vec2(-way.y, way.x);
    float sway = u * u * (.018 * sin(u * 5. + k) + live * .034 * sin(u * 5. - beat)), lean = 2. * u * (.018 * sin(u * 5. + k) + live * .034 * sin(u * 5. - beat));
    vec2 off = way * p.x / 8. + side * (p.z / 8. + sway), run = way * t.x + side * (t.z - lean * 3. * t.x);
    vec3 away = normalize(vec3(fwd.x, 0., fwd.z));       // tipped a little towards us, as painters do
    vec2 flat2 = vec2(dot(run, right.xz), dot(run, away.xz) * .84), cross2 = vec2(dot(vec2(-run.y, run.x), right.xz), dot(vec2(-run.y, run.x), away.xz) * .84);
    q = vec3(middle.x, 0., middle.y) + right * dot(off, right.xz) + up * (dot(off, away.xz) * .84 - (layer == 0 ? .050 : 0.));
    dir = normalize(flat2); size = vec2(len * length(flat2), wid * max(.55, length(cross2)) * mix(.80, 1., abs(dir.x)));
    alpha = layer == 0 ? .22 : .86;
  } else {
    vec3 b = cross(m, d);
    vec2 u = vec2(dot(d, right), dot(d, up)), v = vec2(dot(b, right), dot(b, up));
    float lu = length(u);
    dir = lu > .02 ? u / lu : vec2(1., 0.);
    if (kind == ${BOAT}) { if (dot(m, view) < .0) down = 0.; size = vec2(len * max(lu, .12), wid * max(length(v), .14)); }
    else size = vec2(len * max(lu, kind == ${ROCK} ? .26 : .45), wid * (kind == ${ROCK} ? max(length(v), .24) : 1.));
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

  if (kind == ${BOAT} && layer == 3) col += night * vec3(2.8, 1.25, .28);        // the lantern, and what it reaches
  { vec3 to = lamp - p; float far = dot(to, to); col += c * night * lantern * vec3(2.3, 1.05, .30) * (water ? .35 : .30 + .70 * clamp(dot(n, to) / sqrt(far + 1e-4), 0., 1.)) / (1. + far * 26.) * .9; }
  if (kind == ${BOAT} && layer == 0) { col = vec3(3.2, 1.5, .42); alpha = night * lantern * .13 * (1. + .12 * sin(time * 5.3 + seed * 9.) * live); }
  if (water) {
    float far = clamp(dot(q, -normalize(vec3(fwd.x, 0., fwd.z))) * -.16 + .45, 0., 1.);
    vec3 sky = mix(vec3(.66, .77, .80), vec3(.045, .080, .125), night);
    vec3 base = c * mix(vec3(1.18, 1.22, 1.22), vec3(.070, .105, .150), night);
    col = mix(base, sky, .06 + .50 * far * far + (layer == 3 ? .12 : .26) * (seed - .5) * (.4 + far));
    col *= .80 + .20 * lit;
    if (kind == ${GLINT}) { col = mix(vec3(.93, .97, .96), vec3(.50, .64, .86), night); alpha *= mix(1., .55, night); }
  }
  if (kind == ${FISH}) col = mix(c * mix(vec3(2.1, 1.85, 1.6), vec3(.16, .18, .24), night), mix(vec3(.16, .33, .36), vec3(.010, .022, .034), night), layer == 0 ? 0. : .24);
  if (mirror) {                                        // what the lake makes of it
    float k = eye.y / (eye.y - q.y); vec3 w = eye + rel * k; float r = length(w.xz), e = edgeAt(atan(w.z, w.x));
    float front = dot(w.xz, normalize(fwd.xz)); if (r > e + .3 - .5 * seed || front < -3.25) down = 0.;
    float deep = p.y;
    q += right * (.012 + .030 * deep) * (sin(w.z * 21. + time * 1.1 * live + seed * 1.5) + .6 * sin(w.z * 47. - time * 1.7 * live)) + right * (seed - .5) * (.05 + .07 * deep);
    rel = q - eye;
    dir = normalize(mix(dir * sign(dir.x + .0001), vec2(1., 0.), .86));
    size = vec2(max(size.x, size.y) * (1.10 + .7 * seed), max(min(size.x, size.y) * .82, .018));
    vec3 lake = mix(vec3(.105, .205, .225), vec3(.008, .018, .030), night);
    col = mix(col * vec3(.66, .78, .80), lake, .30 + .10 * deep);
    alpha = (kind == ${BOAT} && layer == 0 ? alpha : .86 - .16 * deep) * smoothstep(e + .5, e - .1, r);
  }

  float z = dot(rel, fwd);
  vec2 c0 = vec2(dot(rel, right), dot(rel, up)) / z;
  size = size / z * .5;
  float u = corner.x, along = -1. + (u + 1.) * down;     // strokes are pulled, not faded in
  float bend = (hash(seed * 91.) - .5) * (kind == ${BOAT} || kind == ${FISH} ? .02 : kind == ${ROCK} || water ? .10 : .32);
  float taper = kind == ${GRASS} ? mix(1., .25, u * .5 + .5) : kind == ${FIR} ? mix(1., .55, u * .5 + .5) : 1.;
  vec2 nor = vec2(-dir.y, dir.x);
  c0 += dir * along * size.x + nor * (corner.y * size.y * taper + bend * size.x * (along * along - .33));
  col = 1. - exp(-col * mix(1.28, 1.9, night));
  tint = pow(col, vec3(1. / 2.2));
  float grey = dot(tint, vec3(.3, .59, .11));
  tint = clamp(mix(vec3(grey), tint, 1.14), 0., 1.);
  { vec3 paper = mix(vec3(.992, .992, .988), vec3(.055, .071, .078), night); float g = dot(tint, vec3(.3, .59, .11));
    vec3 wash = mix(paper - vec3(.035, .030, .026) - (1. - g) * vec3(.27, .255, .245), paper + vec3(.012, .016, .019) + g * vec3(.17, .20, .22), night);
    tint = mix(tint, wash, pale); }
  relief = dot(nor, normalize(vec2(-.62, .78))) * (water || kind == ${FISH} ? .12 : kind == ${BOAT} ? .5 : 1.) * (1. - pale * .6) * smoothstep(.0015, .010, size.y);   // only where there is paint enough
  st = vec2(u, corner.y);
  gl_Position = down <= 0. || alpha < .02 ? vec4(9., 9., 9., 1.) : vec4(c0 * lens + shift, 0., 1.);
}`;

const FS = `#version 300 es
precision mediump float;
in vec2 st; in vec3 tint; in float alpha, seed, relief; out vec4 o;
uniform sampler2D bristle;
void main(){
  float v = st.y * .5 + .5, u = st.x * .5 + .5;
  vec2 at = vec2(u * .45 + seed * 7.13, v * .38 + seed * 3.71), b = texture(bristle, at).rg;
  float a = smoothstep(0., .08 + .12 * b.r, u) * smoothstep(0., .12 + .36 * b.r, 1. - u)
          * (1. - smoothstep(.74, 1., abs(st.y) + (b.r - .5) * .36));
  a *= mix(1., smoothstep(.10, .46, b.r + .55 * (1. - u)), .8) * alpha;
  if (a < .015) discard;
  float slope = texture(bristle, at + vec2(0., .022)).r - b.r + .16 * st.y * st.y * st.y;      // the paint has thickness, and the light finds it
  vec3 c = tint * (1. + (b.r - .5) * .13 + (b.g - .5) * .12 - slope * relief * .20);
  o = vec4(clamp(c, 0., 1.) * a, a);
}`;

/* The opening. The finished picture is drawn out of sight, and one wide flat brush wipes it onto the
   paper. It lands at the top of the tallest fir and zigzags down to the foot of the lake without
   lifting. Its corners are in the picture's own units, with the middle at 0, 0. */
const ZIGZAG = [                                       // where the brush turns, half its width, and seconds to get there
  [.10, 2.06, .44, 0],
  [-1.40, 1.45, .56, .28],
  [1.45, .82, .66, .34],
  [-3.70, -.30, .74, .47],
  [3.75, -1.02, .80, .51],
  [-3.75, -2.02, .80, .55],
];
const OPENING = ZIGZAG.reduce((sum, corner) => sum + corner[3], .55);      // seconds

// The brush's path as a ribbon: where, how far along and across, which way, when, and how close to a turn.
const zigzag = () => {
  const STEPS = 48, SLANT = [.21, .98], points = [];
  let start = 0, along = 0;
  for (let leg = 1; leg < ZIGZAG.length; leg++) {
    const [x0, y0, wide0] = ZIGZAG[leg - 1], [x1, y1, wide1, takes] = ZIGZAG[leg], last = leg === ZIGZAG.length - 1;
    for (let i = leg > 1 ? 1 : 0; i <= STEPS; i++) {
      const u = i / STEPS, slow = .5 - .5 * Math.cos(Math.PI * u);           // a hand slows down to turn, but not to land or to leave
      const e = u + (slow - u) * .8 * (leg === 1 ? u : last ? 1 - u : 1), fall = u + (e - u) * .45;
      const x = x0 + (x1 - x0) * e, y = y0 + (y1 - y0) * fall + .014 * Math.abs(x1 - x0) * Math.sin(Math.PI * e);
      const rim = Math.min(leg === 1 ? 9 : Math.abs(x - x0), last ? 9 : Math.abs(x - x1));
      points.push({ x, y, wide: wide0 + (wide1 - wide0) * u, time: start + takes * u, rim });
    }
    start += takes;
  }
  const out = [];
  points.forEach((p, i) => {
    const q = points[Math.max(0, i - 1)], r = points[Math.min(points.length - 1, i + 1)];
    along += Math.hypot(p.x - q.x, p.y - q.y);
    const way = Math.atan2(r.y - q.y, r.x - q.x), turn = way > 1.6 ? way - 2 * Math.PI : way;       // right is 0, left is -pi, and it always turns downwards
    for (const v of [-1, 1]) out.push(p.x + v * p.wide * SLANT[0], p.y + v * p.wide * SLANT[1], along, v, turn, p.time, p.rim);
  });
  return { ribbon: new Float32Array(out), count: points.length * 2, along };
};

const NOISE = `
float hash(vec2 p){ p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float noise(vec2 p){ vec2 i = floor(p), f = p - i; f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y); }`;

// Where the brush has been. Red: how wet. Green: which way it went. Blue: the ridges. Alpha: paint or paper.
const SWIPE_VS = `#version 300 es
precision highp float;
in vec4 place; in vec3 pace; uniform vec2 lens; out vec2 at; out vec3 how;
void main(){ at = place.zw; how = pace; gl_Position = vec4(place.xy / 11. * lens, 0., 1.); }`;
const SWIPE_FS = `#version 300 es
precision highp float;
in vec2 at; in vec3 how; uniform float now, unit, along; out vec4 o;${NOISE}
void main(){
  float v = at.y, y = v * .6;
  float hair = noise(vec2(y * 64. + 3., at.x * .55)), lock = noise(vec2(y * 13. + 3., at.x * .8)), tooth = noise(vec2(at.x * .35, y) * min(85., unit * .4));
  float ends = .6 * noise(vec2(y * 13. + 9., at.x * .06)) + .4 * noise(vec2(y * 50. + 9., at.x * .06));
  if (how.z < .46 * ends - .12) discard;                                            // no two bristles turn in the same place
  if (at.x < .10 * v * v + .30 * lock + .12 * hair - .04) discard;                              // or land in it
  float age = now - how.y - .014 * v * v - .018 * (1. - lock) - .030 * (1. - hair);              // seconds since the brush went by
  if (age < 0.) discard;
  float load = .55 * hair + .45 * lock + .22 * (tooth - .5), left = along - at.x;
  float dry = -.14 + .34 * smoothstep(.72, 1., abs(v)) + .70 * smoothstep(1.9, 0., left) + .25 * smoothstep(.5, 0., at.x) - 1.1 * smoothstep(.35, 1.0, age) * (1. - smoothstep(.45, .85, abs(v)));
  float a = smoothstep(dry - .07, dry + .07, load);
  a *= smoothstep(1., .97, abs(v) + .13 * (1. - lock) + .05 * (1. - hair));
  if (a < .01) discard;
  float turned = smoothstep(.75, .1, how.z), sets = (.12 + .12 * hair + .30 * noise(vec2(y * 7. + 3., at.x * .8))) * (1. - .85 * turned), wet = 1. - smoothstep(sets, sets + .24 - .12 * turned, age);
  float ridge = .62 * (noise(vec2(y * 64. + 3.55, at.x * .55)) - hair) + .45 * (noise(vec2(y * min(150., unit * .4) + 3., at.x * .9)) - .5) + .40 * (noise(vec2(y * 27. + 3., at.x * .4)) - .5);
  o = vec4(wet, how.x * .2 + .8, clamp(ridge * 1.1 + .5, 0., 1.), 1.) * a;
}`;
const WIPE_VS = `#version 300 es
void main(){ gl_Position = vec4(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1., 0., 1.); }`;
const WIPE_FS = `#version 300 es
precision highp float;
uniform sampler2D picture, swiped; uniform float unit, settled; out vec4 o;${NOISE}
void main(){
  vec2 size = vec2(textureSize(picture, 0));
  vec4 f = texelFetch(swiped, ivec2(gl_FragCoord.xy), 0);
  float there = mix(f.a, 1., settled);
  if (there < .004) discard;
  vec3 k = f.a > 0. ? f.rgb / f.a : vec3(0., .8, .5);
  float wet = k.r * (1. - settled), angle = (k.g - .8) * 5., reach = wet * wet * unit * (.95 + 1.1 * (k.b - .5));
  vec2 way = vec2(cos(angle), sin(angle)), at = gl_FragCoord.xy + vec2(-way.y, way.x) * (k.b - .5) * reach * .36;   // each bristle has a colour of its own
  vec4 c = vec4(0.); float all = 0.; int n = reach > .5 ? 24 : 1;
  float lod = log2(max(1., reach / 60.)), stray = hash(gl_FragCoord.xy);
  for (int i = 0; i < n; i++) { float x = (float(i) + (n > 1 ? stray : 0.)) / 24., w = 1. - .75 * x; c += w * textureLod(picture, (at - way * reach * (n > 1 ? x - .2 + (k.b - .5) * 1.5 : 0.)) / size, lod); all += w; }
  c /= all;
  float a = mix(c.a, smoothstep(.15, .55, c.a + (k.b - .5) * .5) * smoothstep(.06, .24, c.a), min(1., wet * 2.));             // past the edge of things the bristles run dry
  a = mix(min(a, texelFetch(picture, ivec2(gl_FragCoord.xy), 0).a), a, smoothstep(.12, .6, wet));                            // and what they left there is the first to go
  c *= a / max(c.a, .001);
  c.rgb *= 1. + (k.b - .5) * (k.b > .5 ? .30 : .52) * min(1., wet * 1.6);
  o = vec4(min(c.rgb, c.a), c.a) * there;
}`;

const makeProgram = (gl, vertex = VS, fragment = FS) => {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  const at = {};
  for (let i = 0; i < gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS); i++) { const { name } = gl.getActiveUniform(program, i); at[name.replace('[0]', '')] = gl.getUniformLocation(program, name); }
  return { program, at };
};

// Draws a picture as it is being wiped on. Holds two canvas-sized textures until it is thrown away.
const wiper = (gl) => {
  const swipe = makeProgram(gl, SWIPE_VS, SWIPE_FS), wipe = makeProgram(gl, WIPE_VS, WIPE_FS), path = gl.createVertexArray(), strip = gl.createBuffer(), { ribbon, count, along } = zigzag(), sorted = gl.getParameter(gl.ARRAY_BUFFER_BINDING);
  gl.bindVertexArray(path); gl.bindBuffer(gl.ARRAY_BUFFER, strip); gl.bufferData(gl.ARRAY_BUFFER, ribbon, gl.STATIC_DRAW);
  for (const [name, size, from] of [['place', 4, 0], ['pace', 3, 16]]) { const k = gl.getAttribLocation(swipe.program, name); gl.enableVertexAttribArray(k); gl.vertexAttribPointer(k, size, gl.FLOAT, false, 28, from); }
  gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, sorted);                     // the strokes are sorted into whatever is bound
  const layers = [2, 3].map((unit) => ({ unit, texture: gl.createTexture(), frame: gl.createFramebuffer() }));
  let w = 0, h = 0;
  gl.useProgram(swipe.program);
  gl.uniform1f(swipe.at.along, along);
  gl.useProgram(wipe.program);
  gl.uniform1i(wipe.at.picture, 2); gl.uniform1i(wipe.at.swiped, 3);
  return {
    // The picture is drawn again only when asked: the brush moves faster than the wind.
    draw(width, height, fit, seconds, picture) {
      const fresh = w !== width || h !== height;
      if (fresh) {
        w = width; h = height;
        for (const { unit, texture, frame } of layers) {
          gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, texture);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, unit === 2 ? gl.LINEAR_MIPMAP_LINEAR : gl.NEAREST);
          for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
          gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
          gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
        }
      }
      if (fresh || picture.due) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, layers[0].frame); picture.paint();
        gl.activeTexture(gl.TEXTURE2); gl.generateMipmap(gl.TEXTURE_2D);
      }
      gl.bindVertexArray(path); gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, layers[1].frame); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(swipe.program); gl.uniform2f(swipe.at.lens, fit / w, fit / h); gl.uniform1f(swipe.at.now, seconds); gl.uniform1f(swipe.at.unit, fit / 22);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, count);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(wipe.program); gl.uniform1f(wipe.at.unit, fit / 22); gl.uniform1f(wipe.at.settled, Math.max(0, Math.min(1, (seconds - OPENING + .4) / .4)));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindVertexArray(null);
    },
    dispose() {
      for (const { texture, frame } of layers) { gl.deleteTexture(texture); gl.deleteFramebuffer(frame); }
      gl.deleteProgram(swipe.program); gl.deleteProgram(wipe.program); gl.deleteVertexArray(path); gl.deleteBuffer(strip);
    },
  };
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

const unfold = (x, y) => {                 // octahedral direction, 0..62
  x = x / 31 - 1; y = y / 31 - 1;
  let z = 1 - Math.abs(x) - Math.abs(y);
  if (z < 0) [x, y] = [(1 - Math.abs(y)) * (x < 0 ? -1 : 1), (1 - Math.abs(x)) * (y < 0 ? -1 : 1)];
  const l = Math.hypot(x, y, z) || 1;
  return [x / l, y / l, z / l];
};
const fold = ([x, y, z]) => {
  const s = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1; x /= s; y /= s;
  if (z < 0) [x, y] = [(1 - Math.abs(y)) * (x < 0 ? -1 : 1), (1 - Math.abs(x)) * (y < 0 ? -1 : 1)];
  return Math.round((x * .5 + .5) * 255) | Math.round((y * .5 + .5) * 255) << 8;
};
const unit = ([x, y, z]) => { const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

// Fir sprays, grass tufts and leaf clusters are stored once and grown here.
const kidsOf = (kind, layer) => kind === FIR ? [0, 0, 3, 2][layer] : kind === GRASS ? 9 : kind === LEAF ? [0, 0, 3, 4][layer] : 0;
const WILD = { [ROCK]: [.055, .02], [FIR]: [.11, .05], [GRASS]: [.12, .05], [LEAF]: [.10, .05], [WOOD]: [.12, .04], [WATER]: [.06, .035], [GLINT]: [0, 0], [BOAT]: [.05, .02], [FISH]: [.04, .02] };

const unpack = (buffer) => {
  const head = new DataView(buffer), groups = [], records = head.getUint32(4, true), lamp = [8, 12, 16].map((k) => head.getFloat32(k, true));
  const shore = Float32Array.from({ length: 64 }, (_, k) => head.getFloat32(20 + k * 4, true));
  let at = 276;
  for (let g = head.getUint32(0, true); g--; at += 20) groups.push([0, 4, 8, 12, 16].map((k) => head.getUint32(at + k, true)));
  const stream = () => new Uint8Array(buffer, (at += records) - records, records);
  const place = [0, 1, 2].map(() => [stream(), stream()]), [n0, n1, t0, t1, r, g, b, long, wide, ao, s0, s1, s2, rank] = Array.from({ length: 14 }, stream);
  const share = (code) => { let i = 1; while (code >= CODES[i]) i++; return STOPS[i - 1] + (code + .5 - CODES[i - 1]) / (CODES[i] - CODES[i - 1]) * (STOPS[i] - STOPS[i - 1]); };

  let count = 0, N = 0, seed = 9;
  for (const [world, , kind, layer, size] of groups) { const n = size * (1 + kidsOf(kind, layer)); count += n; if (!world) N += n; }
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647, spread = (k) => (random() * 2 - 1) * k;
  const rows = Math.ceil(count / ROW), data = new Uint32Array(rows * ROW * TEXELS * 4);
  const pos = new Float32Array(count * 3), form = new Uint8Array(count), only = new Uint8Array(count), ranks = new Float32Array(count);
  let i = 0, o = 0, filling = 0;
  const lay = (kind, layer, p, n, t, len, wid, light = 1, own = 1) => {
    const [v, h] = WILD[kind], bright = 1 + spread(v * (layer ? 1 : .55)), shade = (c, k) => Math.max(0, Math.min(255, Math.round(c / 63 * 255 * bright * own * (1 + spread(k)))));
    const sunlit = (x) => Math.min(31, Math.round(x * light)), where = p.map((x) => Math.max(0, Math.min(65535, Math.round((x + 4) * 8192)))), k = o * TEXELS * 4;
    data[k] = where[0] | where[1] << 16; data[k + 1] = (where[2] | layer << 19 | Math.round(ao[i] / 15 * 7) << 21) >>> 0;
    data[k + 2] = (fold(n) | fold(t) << 16) >>> 0; data[k + 3] = shade(r[i], h) | shade(g[i], h * .6) << 8 | shade(b[i], h) << 16;
    ranks[o] = share(rank[i]);
    data[k + 4] = (Math.round(ranks[o] * 65535) | Math.round(len * 32768) << 16) >>> 0;
    data[k + 5] = (Math.round(wid * 65535) | sunlit(s0[i]) << 16 | sunlit(s1[i]) << 21 | sunlit(s2[i]) << 26) >>> 0;
    data[k + 6] = kind | (filling >> 4) << 4 | (filling & 15) << 6;
    pos.set(p, o * 3); only[o] = filling >> 4; form[o++] = kind | layer << 4;
  };
  for (const [, tag, kind, layer, size] of groups) {
    filling = tag;
    const last = [2048, 2048, 2048], kids = kidsOf(kind, layer);
    for (let j = 0; j < size; j++, i++) {
      const p = last.map((x, k) => { const z = place[k][0][i] | place[k][1][i] << 8; return (last[k] = x + (z & 1 ? -(z + 1) / 2 : z / 2)) / 4095 * 8 - 4; });
      const n = unfold(n0[i], n1[i]), t = unfold(t0[i], t1[i]), len = .01 * 180 ** (long[i] / 63), wid = .003 * 200 ** (wide[i] / 63);
      if (kind === GRASS) {
        for (let k = 0; k <= kids; k++) { const a = random() * 6.283, d = unit([t[0] + Math.cos(a) * .42, 1, t[2] + Math.sin(a) * .42]), l = len * (.7 + .6 * random()); lay(kind, layer, [p[0] + Math.cos(a) * .026 + d[0] * l * .42, p[1] + d[1] * l * .42, p[2] + Math.sin(a) * .026 + d[2] * l * .42], unit([Math.cos(a) * .4, 1, Math.sin(a) * .4]), d, l, wid * (.7 + .5 * random()), 1, .66 + .42 * random()); }
        continue;
      }
      if (kind === LEAF && kids) {
        for (let k = 0; k <= kids; k++) { const off = [spread(1), spread(.7), spread(1)].map((x) => x * len * 1.15), m = unit(n.map((x) => x + spread(.45))); lay(kind, layer, p.map((x, q) => x + off[q]), m, unit(t.map((x) => x + spread(.9))), len * (.62 + .5 * random()), wid * (.62 + .5 * random()), .80 + .36 * random()); }
        continue;
      }
      lay(kind, layer, p, n, t, len, wid);
      if (kids) {                                      // needles, fanning from the twig
        const side = cross(n, t);
        for (let k = 0; k < kids; k++) { const s = k % 2 ? 1 : -1, along = random() - .32, d = unit(t.map((x, q) => x + side[q] * s * (.35 + .5 * random()) + (q === 1 ? -.12 * random() : 0))); lay(kind, layer, p.map((x, q) => x + t[q] * len * along * .8 + side[q] * s * len * (.10 + .20 * random()) + n[q] * .006), n, d, len * (.42 + .28 * random()), wid * (.40 + .22 * random()), .84 + .34 * random(), .92 + .24 * random()); }
      }
    }
  }
  return { data, rows, count, N, pos, form, only, ranks, lamp, shore };
};

export async function islet(canvas, { src, recall = .512, night = false, still = false, yaw = 0, onlost } = {}) {
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'low-power' });
  if (!gl) throw new Error('WebGL2 is unavailable');
  const response = await fetch(src);
  if (!response.ok) throw new Error(`Could not load the strokes: ${response.status}`);
  const buffer = await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const { data, rows, count, N, pos, form, only, ranks, lamp, shore } = unpack(buffer);

  const { program, at } = makeProgram(gl);
  gl.useProgram(program);
  const texture = (unit, internal, w, h, format, type, pixels, filter, wrap) => {
    gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, internal, w, h, 0, format, type, pixels);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, filter);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, wrap);
  };
  texture(0, gl.RGBA32UI, ROW * TEXELS, rows, gl.RGBA_INTEGER, gl.UNSIGNED_INT, data, gl.NEAREST, gl.CLAMP_TO_EDGE);
  const b = bristles();
  texture(1, gl.RG8, b.w, b.h, gl.RG, gl.UNSIGNED_BYTE, b.out, gl.LINEAR, gl.REPEAT);
  gl.uniform1i(at.strokes, 0); gl.uniform1i(at.bristle, 1); gl.uniform3fv(at.lamp, lamp); gl.uniform1fv(at.shore, shore); gl.uniform1f(at.total, N);

  const cornerAt = gl.getAttribLocation(program, 'corner'), idAt = gl.getAttribLocation(program, 'aId');
  const strip = []; for (let i = 0; i <= 4; i++) strip.push(i / 2 - 1, -1, i / 2 - 1, 1);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(strip), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(cornerAt); gl.vertexAttribPointer(cornerAt, 2, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.enableVertexAttribArray(idAt); gl.vertexAttribDivisor(idAt, 1); gl.vertexAttribIPointer(idAt, 1, gl.UNSIGNED_INT, 0, 0);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  // Back to front, in five passes: the lake, what swims in it, what it reflects, its glints, then the islet.
  const BUCKETS = 8192, order = new Uint32Array(count * 2), keys = new Uint16Array(count), tally = new Uint32Array(BUCKETS + 1);
  const [lake, fish, mirrored, glints, solid] = [[], [], [], [], []];       // [stroke, how far to pull it forward]
  for (let i = 0; i < count; i++) {
    const kind = form[i] & 15, layer = form[i] >> 4;
    if (kind === WATER) lake.push([i, (3 - layer) * 8.4]);
    else if (kind === FISH) fish.push([i, 4 - layer]);
    else if (kind === GLINT) glints.push([i, 0]);
    else {
      solid.push([i, kind === BOAT ? -layer * .012 : -layer * .055]);
      if (layer < 3 || kind === BOAT || i % 3 === 0) mirrored.push([i, -layer * .05]);
    }
  }
  const passes = [[lake, 1, 4.2, 33.6, 0], [fish, 0, 0, 5, 0], [mirrored, -1, 3.5, 7, 1000000], [glints, 1, 4.2, 8.4, 0], [solid, 1, 3.5, 7, 0]]
    .map(([list, flip, near, range, flag]) => ({ ids: Uint32Array.from(list, (x) => x[0]), pull: Float32Array.from(list, (x) => x[1] + near), flip, range, flag }));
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
    const lo = Math.min(state.laid, state.recall), hi = Math.max(state.laid, state.recall);
    drawn = 0;
    for (const { ids, pull, flip, range, flag } of passes) {
      const level = flip ? 1 : 0, x = -level * fwd[0] / range * BUCKETS, y = -flip * fwd[1] / range * BUCKETS, z = -level * fwd[2] / range * BUCKETS, w = -BUCKETS / range;
      tally.fill(0);
      for (let j = 0; j < ids.length; j++) {
        const i = ids[j];
        if (i < N ? ranks[i] > hi : ranks[i] < lo || !(state.wanted >> only[i] & 1)) { keys[j] = BUCKETS; continue; }
        const k = BUCKETS + pos[i * 3] * x + pos[i * 3 + 1] * y + pos[i * 3 + 2] * z + pull[j] * w | 0;
        tally[(keys[j] = k < 0 ? 0 : k >= BUCKETS ? BUCKETS - 1 : k) + 1]++;
      }
      for (let k = 0; k < BUCKETS; k++) tally[k + 1] += tally[k];
      const n = tally[BUCKETS];
      for (let j = 0; j < ids.length; j++) if (keys[j] < BUCKETS) order[drawn + tally[keys[j]]++] = ids[j] + flag;
      drawn += n;
    }
    gl.bufferData(gl.ARRAY_BUFFER, order.subarray(0, drawn), gl.DYNAMIC_DRAW);
  };

  const state = { filled: [1, 1, 0], filling: 'fish', wanted: 7, yaw, turn: yaw, el: .235, laid: recall, opening: null, show: 0, showTo: 0, recall, night: night ? 1 : 0, nightTo: night ? 1 : 0, sun: 1.2, sunTo: 1.2 };
  let quality = 1, pace = .033, wipes = null;
  let sortedYaw = NaN, sortedEl = NaN;
  const resize = () => {
    const ratio = Math.min(devicePixelRatio || 1, 2) * quality, w = Math.round(canvas.clientWidth * ratio), h = Math.round(canvas.clientHeight * ratio);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    return [w, h];
  };
  const draw = (time, due = true) => {
    const [w, h] = resize();
    if (!w || !h) return;
    aim(state.yaw, state.el);
    const wanted = state.wanted;
    state.wanted = state.filled.reduce((bits, there, k) => bits | (there > 0) << k, 0);
    if (Math.abs(state.yaw - sortedYaw) > .012 || Math.abs(state.el - sortedEl) > .012 || !drawn || state.laid !== state.recall || state.stale || wanted !== state.wanted) { sort(); sortedYaw = state.yaw; sortedEl = state.el; state.stale = state.laid !== state.recall; }
    const halfW = (canvas.clientWidth < 760 ? 3.4 : 3.95) / DISTANCE, halfH = 2.22 / DISTANCE, fit = Math.min(w / halfW, h / halfH);
    const picture = { due, paint: () => paint(time, w, h, fit) };
    if (state.opening === null) { wipes?.dispose(); wipes = null; picture.paint(); } else (wipes ??= wiper(gl)).draw(w, h, fit, state.opening, picture);
  };
  const paint = (time, w, h, fit) => {
    gl.useProgram(program);
    gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform3fv(at.eye, eye); gl.uniform3fv(at.right, right); gl.uniform3fv(at.up, up); gl.uniform3fv(at.fwd, fwd);
    gl.uniform2f(at.lens, fit / w, fit / h); gl.uniform2f(at.shift, 0, 0);
    gl.uniform1f(at.laid, state.laid); gl.uniform3fv(at.filled, state.filled); gl.uniform1f(at.lantern, Math.min(...[0, 2].map((k) => state.filled[k]), 1 - Math.max(0, Math.min(1, (state.laid - .55) / .1)))); gl.uniform1f(at.show, state.show); gl.uniform1f(at.soft, Math.max(1, Math.min(420, Math.abs(state.recall - state.laid) * N)));   // at rest, every stroke is finished
    gl.uniform1f(at.time, time); gl.uniform1f(at.sun, state.sun); gl.uniform1f(at.night, state.night);
    gl.uniform1f(at.live, still ? 0 : 1); gl.uniform1f(at.el, state.el);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, strip.length / 2, drawn);
  };

  const goal = () => [state.filling !== 'nothing', state.filling === 'fish', state.filling === 'boat'].map(Number);
  const settle = (k) => goal().forEach((to, i) => { const at = state.filled[i] + (to - state.filled[i]) * k; state.filled[i] = Math.abs(to - at) < .004 ? to : at; });
  let frame = 0, last = 0, visible = true, spin = 0, clock = 0, painted = 0, dead = false;
  const tick = (now) => {
    frame = 0;
    if (dead || !visible || document.hidden) { last = 0; return; }
    if (last && now - last < (state.opening === null ? 30 : 0)) { frame = requestAnimationFrame(tick); return; }   // painters are not fast
    const dt = last ? Math.min(.1, (now - last) / 1000) : .033;
    last = now; clock += dt;
    pace += (dt - pace) * .06;                            // too much for this device: use a smaller canvas
    if (pace > .055 && quality > .5) { quality *= .75; pace = .033; }
    if (state.opening !== null) { state.opening += Math.min(dt, .034); if (state.opening >= OPENING) state.opening = null; }   // a slow start skips nothing
    state.laid += (state.recall - state.laid) * (1 - Math.exp(-dt * 2.4));
    if (Math.abs(state.recall - state.laid) < .0008) state.laid = state.recall;
    settle(1 - Math.exp(-dt * 3));
    state.show += (state.showTo - state.show) * (1 - Math.exp(-dt * 4));
    state.turn += spin * dt; spin *= Math.exp(-dt * 3.2);
    state.yaw = state.turn + .09 * Math.sin(clock * .11);
    state.night += (state.nightTo - state.night) * (1 - Math.exp(-dt * 3.4));
    state.sun += (state.sunTo - state.sun) * (1 - Math.exp(-dt * 2.2));
    const due = state.opening === null || now - painted > 30;
    if (due) painted = now;
    draw(clock, due);
    frame = requestAnimationFrame(tick);
  };
  const wake = () => { if (!frame && !still) frame = requestAnimationFrame(tick); };
  const now = () => { settle(1); state.laid = state.recall; state.opening = null; state.show = state.showTo; state.night = state.nightTo; state.sun = state.sunTo; state.yaw = state.turn; state.stale = true; draw(0); };

  canvas.addEventListener('webglcontextlost', () => { dead = true; onlost?.(new Error('The graphics context was lost')); });
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; if (visible) wake(); }).observe(canvas);
  new ResizeObserver(() => { if (still) now(); else wake(); }).observe(canvas);
  document.addEventListener('visibilitychange', wake);

  return {
    canvas, state, draw, count,
    recall(share, { opening: first = false } = {}) {
      state.recall = share;
      if (still) return now();
      if (document.hidden || first) now();                // never an empty canvas while paused
      if (first) state.opening = 0;
      wake();
    },
    night(on) { state.nightTo = on ? 1 : 0; if (still) now(); else wake(); },
    fill(what) { if (!FILLINGS.includes(what)) throw new Error(`Unknown filling: ${what}`); state.filling = what; if (still) now(); else wake(); },
    reveal(on) { state.showTo = on ? 1 : 0; if (still) now(); else wake(); },
    light(x) { state.sunTo = 1.2 + (x - .5) * 1.6; if (!still) wake(); },
    turn(dx) { state.turn -= dx * 4; spin = spin * .6 - dx * 4 * 9; if (still) now(); else wake(); },
  };
}
